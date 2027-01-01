import { WIDTH, HEIGHT, paintStroke, compactStrokes, yearOf, galleryYears } from './core.mjs?v=20270101-gallery-cache4';
import { SEASON_YEAR, SITE_URL } from './config.mjs?v=20270101-gallery-cache4';
import { listEmas, saveEma } from './firebase.mjs?v=20270101-gallery-cache4';
import { OmikujiDraw } from './omikuji.mjs?v=20270101-gallery-cache4';
import { Effects } from './effects.mjs?v=20270101-gallery-cache4';
import './shop.mjs?v=20270101-gallery-cache4';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const DRAFT_KEY = `ema_draft_${SEASON_YEAR}_v2`;
const OWNER_KEY = 'ema_owner_id_v1';
let toastTimer;
function toast(message, error = false) {
  const box = $('#toast'); box.textContent = message; box.classList.toggle('error', error); box.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { box.hidden = true; }, error ? 10000 : 5000);
}
function stored(key) { try { return localStorage.getItem(key); } catch { return null; } }
function put(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } }
let ownerId = stored(OWNER_KEY);
if (!ownerId) { ownerId = crypto.randomUUID?.() || `u_${Date.now()}_${Math.random().toString(36).slice(2)}`; put(OWNER_KEY, ownerId); }

let strokes = [], redoStack = [], currentStroke = null, pointerId = null;
let tool = 'pen', color = '#303c37', size = 14;
const bg = $('#bg-canvas'), canvas = $('#strokes-canvas');
const ctx = canvas.getContext('2d');
const background = new Image();
const backgroundReady = new Promise(resolve => {
  background.onload = () => { $('#bg-canvas').getContext('2d').drawImage(background, 0, 0, WIDTH, HEIGHT); resolve(true); };
  background.onerror = () => { toast('絵馬の背景を読み込めませんでした。ページを再読み込みしてください。', true); resolve(false); };
});
background.src = new URL('./ema.png', import.meta.url).href;

function paintAll(context, list, width = WIDTH, height = HEIGHT) {
  context.clearRect(0, 0, width, height);
  list.forEach(stroke => paintStroke(context, stroke, width, height));
}
let frame;
function renderDrawing() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = null; paintAll(ctx, [...strokes, ...(currentStroke ? [currentStroke] : [])]);
    $('#undo').disabled = !strokes.length; $('#redo').disabled = !redoStack.length;
    $('#stage-note').textContent = strokes.length || currentStroke ? '描画中' : '絵馬のお絵描き欄';
  });
}
let draftTimer;
function persistDraft() {
  clearTimeout(draftTimer);
  const ok = put(DRAFT_KEY, JSON.stringify({ strokes, authorName: $('#author-name').value }));
  $('#draft-status').textContent = ok ? '✓ 下書き保存済み' : '下書きを保存できません。画像を保存しておいてください。';
}
function changeDrawing() { renderDrawing(); clearTimeout(draftTimer); draftTimer = setTimeout(persistDraft, 350); }
try {
  const draft = JSON.parse(stored(DRAFT_KEY) || 'null');
  if (draft && Array.isArray(draft.strokes)) {
    strokes = draft.strokes.filter(s => ['pen','eraser','text'].includes(s.type) && Array.isArray(s.points));
    $('#author-name').value = String(draft.authorName || '').slice(0, 30);
    if (strokes.length) $('#draft-status').textContent = '✓ 下書きを復元しました';
  }
} catch { /* A malformed draft must not block the app. */ }
$('#author-name').addEventListener('input', () => { clearTimeout(draftTimer); draftTimer = setTimeout(persistDraft, 350); });
window.addEventListener('pagehide', persistDraft);

function selectTool(next) {
  finishStroke(); tool = next;
  [['pen','pen'],['eraser','eraser'],['text-tool','text']].forEach(([id, value]) => {
    const selected = value === tool; $(`#${id}`).classList.toggle('selected', selected); $(`#${id}`).setAttribute('aria-pressed', String(selected));
  });
  $('#text-options').hidden = next !== 'text';
  if (next === 'text') $('#wish-text').focus();
}
$('#pen').onclick = () => selectTool('pen');
$('#eraser').onclick = () => selectTool('eraser');
$('#text-tool').onclick = () => selectTool('text');
const colors = [['墨','#303c37'],['朱','#b14d42'],['桃','#d88d9e'],['橙','#dc9d55'],['黄','#e3c15a'],['緑','#7a9269'],['青','#718ca7'],['藤','#a18aad'],['白','#ffffff']];
colors.forEach(([name, value]) => {
  const swatch = document.createElement('button'); swatch.className = 'swatch'; swatch.style.setProperty('--swatch', value);
  swatch.setAttribute('aria-label', `${name}色`); swatch.setAttribute('aria-pressed', String(value === color)); swatch.title = `${name}色`;
  swatch.onclick = () => { color = value; $$('.swatch').forEach(el => el.setAttribute('aria-pressed', String(el === swatch))); if (tool === 'eraser') selectTool('pen'); };
  $('#palette').append(swatch);
});
function setSize(value) {
  size = value; $('#size-range').value = value; $('#size-value').value = value;
  $$('.size-button').forEach(button => { const match = Number(button.dataset.size) === value; button.classList.toggle('selected', match); button.setAttribute('aria-pressed', String(match)); });
}
$$('.size-button').forEach(button => { button.onclick = () => setSize(Number(button.dataset.size)); });
$('#size-range').oninput = e => setSize(Number(e.target.value));
function point(event) { const rect = canvas.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }; }
function finishStroke() {
  if (!currentStroke) return;
  strokes.push(currentStroke); currentStroke = null; redoStack = [];
  if (pointerId !== null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  pointerId = null; changeDrawing();
}
canvas.addEventListener('pointerdown', event => {
  if (pointerId !== null || (!event.isPrimary) || (event.pointerType === 'mouse' && event.button !== 0)) return;
  event.preventDefault();
  if (tool === 'text') {
    const text = $('#wish-text').value.trim();
    if (!text) { toast('入れたい文字を書いてから、絵馬をタップしてください。'); $('#wish-text').focus(); return; }
    strokes.push({ type: 'text', text, color, widthNorm: Math.max(64, size * 4) / WIDTH, points: [point(event)] }); redoStack = []; changeDrawing(); return;
  }
  pointerId = event.pointerId; canvas.setPointerCapture(pointerId);
  currentStroke = { type: tool, color, widthNorm: size / WIDTH, points: [point(event)] }; renderDrawing();
});
canvas.addEventListener('pointermove', event => {
  if (!currentStroke || event.pointerId !== pointerId) return;
  event.preventDefault();
  for (const sample of (event.getCoalescedEvents?.() || [event])) {
    const p = point(sample), last = currentStroke.points.at(-1);
    if (Math.hypot(last.x - p.x, last.y - p.y) > 0.0005) currentStroke.points.push(p);
  }
  renderDrawing();
});
canvas.addEventListener('pointerup', event => { if (event.pointerId === pointerId) finishStroke(); });
canvas.addEventListener('pointercancel', event => { if (event.pointerId === pointerId) finishStroke(); });
canvas.addEventListener('lostpointercapture', () => finishStroke());
$('#undo').onclick = () => { finishStroke(); if (strokes.length) { redoStack.push(strokes.pop()); changeDrawing(); } };
$('#redo').onclick = () => { if (redoStack.length) { strokes.push(redoStack.pop()); changeDrawing(); } };
$('#clear').onclick = () => {
  finishStroke(); if (!strokes.length) return;
  if (confirm('下書きを白紙に戻しますか？ 奉納済みの絵馬は消えません。')) { redoStack = []; strokes = []; changeDrawing(); persistDraft(); }
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && currentStroke) finishStroke();
  if (!$('#draw').hidden && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !['INPUT','TEXTAREA'].includes(event.target.tagName)) {
    event.preventDefault(); (event.shiftKey ? $('#redo') : $('#undo')).click();
  }
});

async function composite(target, drawing) {
  if (!(await backgroundReady)) throw new Error('背景画像の読み込みに失敗しました');
  const c = target.getContext('2d'), width = target.width, height = target.height;
  c.clearRect(0, 0, width, height); c.drawImage(background, 0, 0, width, height);
  const layer = document.createElement('canvas'); layer.width = width; layer.height = height;
  paintAll(layer.getContext('2d'), drawing, width, height); c.drawImage(layer, 0, 0);
  return target;
}
async function downloadCanvas(target, name) {
  const blob = await new Promise(resolve => target.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('画像を保存できませんでした');
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
$('#download-ema').onclick = async () => {
  finishStroke();
  try { const out = document.createElement('canvas'); out.width = WIDTH; out.height = HEIGHT; await composite(out, strokes); await downloadCanvas(out, `ずずノ神社-${SEASON_YEAR}-絵馬.png`); toast('保存しました。'); } catch { toast('画像を保存できませんでした。時間をおいて、もう一度お試しください。', true); }
};
let saving = false;
$('#save-ema').onclick = async () => {
  finishStroke(); if (saving) return;
  if (!strokes.some(s => s.type !== 'eraser')) { toast('まず、絵馬に願いや絵を書いてみてください。'); return; }
  if (!(await backgroundReady)) { toast('絵馬の背景を読み込めていないため、奉納できません。再読み込みしてください。', true); return; }
  const drawing = compactStrokes(strokes);
  const payload = { strokes: drawing, authorName: $('#author-name').value.trim().slice(0, 30), ownerId, seasonYear: SEASON_YEAR, schemaVersion: 2, xText: `ずずノ神社で絵馬を書きました。 #ズズ絵馬` };
  if (new TextEncoder().encode(JSON.stringify(payload)).length > 850000) { toast('絵馬のデータが大きくなりました。「画像を保存」で残してください。', true); return; }
  saving = true; const button = $('#save-ema'); button.disabled = true; button.textContent = '奉納中…';
  try {
    await saveEma(payload);
    // Keep the draft: the successful submission must never erase work made while saving.
    persistDraft(); galleryLoadedAt = 0; if (galleryLoading) galleryRefreshQueued = true; selectedYear = SEASON_YEAR; location.hash = 'gallery';
    toast('奉納しました。');
  } catch (error) {
    console.error('ema save failed', error.code || error.message);
    toast('奉納できませんでした。下書きは残っています。「画像を保存」もご利用ください。', true); persistDraft();
  } finally { saving = false; button.disabled = false; button.innerHTML = '<img class="icon" src="assets/icons/upload.svg" alt="">奉納する'; }
};

let allItems = null, selectedYear = 'archive', visibleCount = 18, galleryLoading = false, galleryVersion = 0;
const galleryCards = new Map();
const yieldToInput = () => new Promise(resolve => setTimeout(resolve, 0));
let selectedEma = null, galleryRefreshQueued = false, galleryLoadedAt = 0;
function renderYearTabs() {
  const tabs = $('#year-tabs'); tabs.replaceChildren();
  const choices = ['archive', ...galleryYears(allItems || [], SEASON_YEAR)];
  choices.forEach(year => {
    const button = document.createElement('button'); button.className = 'year-tab'; button.textContent = year === 'archive' ? 'これまでの絵馬' : `${year}年${year === SEASON_YEAR ? ' · 今年' : ''}`;
    button.setAttribute('aria-pressed', String(year === selectedYear)); button.onclick = () => { selectedYear = year; visibleCount = 18; renderGallery(); }; tabs.append(button);
  });
}
async function openEma(item) {
  selectedEma = item; $('#ema-dialog-title').textContent = `${item.authorName || '匿名'}さんの願い`;
  try { await composite($('#ema-preview'), item.strokes || []); $('#ema-dialog').showModal(); } catch { toast('絵馬を表示できませんでした。ページを再読み込みしてください。', true); }
}
$('#close-ema-dialog').onclick = () => $('#ema-dialog').close();
$('#ema-dialog').addEventListener('click', event => { if (event.target === $('#ema-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
$('#download-gallery-ema').onclick = async () => { try { await downloadCanvas($('#ema-preview'), `ずずノ神社-${yearOf(selectedEma, SEASON_YEAR - 1)}-絵馬.png`); } catch { toast('画像を保存できませんでした。', true); } };
let thumbnailJob = 0;
async function drawThumbnails(cards) {
  const job = ++thumbnailJob;
  await yieldToInput();
  for (const { card, thumb, item } of cards) {
    if (job !== thumbnailJob || document.body.dataset.screen !== 'gallery') return;
    if (card.dataset.ready === 'true') continue;
    if (!(await backgroundReady)) return;
    const width = thumb.width, height = thumb.height, c = thumb.getContext('2d');
    c.clearRect(0, 0, width, height);
    c.drawImage(background, 0, 0, width, height);
    const layer = document.createElement('canvas'); layer.width = width; layer.height = height;
    const drawing = item.strokes || [], ink = layer.getContext('2d');
    for (let i = 0; i < drawing.length; i++) {
      paintStroke(ink, drawing[i], width, height);
      if (i % 24 === 23) {
        await yieldToInput();
        if (job !== thumbnailJob || document.body.dataset.screen !== 'gallery') return;
      }
    }
    c.drawImage(layer, 0, 0);
    card.dataset.ready = 'true';
    // Let this picture reach the screen and handle clicks before painting the next.
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }
  if (job === thumbnailJob) $('#gallery-grid').setAttribute('aria-busy', String(galleryLoading));
}
function renderGallery() {
  ++galleryVersion;
  renderYearTabs(); const grid = $('#gallery-grid');
  $('#archive-note').hidden = selectedYear === 'archive' || selectedYear === SEASON_YEAR;
  const items = (allItems || []).filter(item => selectedYear === 'archive' || yearOf(item, SEASON_YEAR - 1) === selectedYear);
  $('#gallery-status').textContent = galleryLoading ? (items.length ? `${items.length}枚 · 続きを読み込み中…` : '読み込み中…') : !allItems ? '絵馬を読み込むには「更新」を押してください。' : items.length ? `${items.length}枚` : selectedYear === SEASON_YEAR ? 'まだ絵馬がありません。' : 'この年の絵馬はありません。';
  const cards = items.slice(0, visibleCount).map(item => {
    const key = item.id || item;
    if (galleryCards.has(key)) return galleryCards.get(key);
    const card = document.createElement('article'); card.className = 'gallery-card';
    const button = document.createElement('button'); button.setAttribute('aria-label', `${item.authorName || '匿名'}さんの絵馬を大きく見る`);
    const thumb = document.createElement('canvas'); thumb.width = 420; thumb.height = Math.round(420 * HEIGHT / WIDTH); thumb.setAttribute('aria-hidden', 'true'); button.append(thumb); button.onclick = () => openEma(item);
    const meta = document.createElement('div'); meta.className = 'gallery-meta'; const name = document.createElement('span'); name.textContent = item.authorName || '匿名';
    const date = document.createElement('time');
    if (item.createdAt?.seconds) { const d = new Date(item.createdAt.seconds * 1000); date.dateTime = d.toISOString(); date.textContent = d.toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' }); }
    else date.textContent = '以前の奉納';
    meta.append(name, date); card.append(button, meta);
    const entry = { card, thumb, item }; galleryCards.set(key, entry); return entry;
  });
  const wanted = new Set(cards.map(entry => entry.card));
  for (const card of [...grid.children]) if (!wanted.has(card)) card.remove();
  // Reuse already-painted thumbnails when new records arrive or tabs change.
  cards.forEach(({ card }, index) => { if (grid.children[index] !== card) grid.insertBefore(card, grid.children[index] || null); });
  if (galleryLoading) {
    const count = cards.length ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const placeholder = document.createElement('article'); placeholder.className = 'gallery-placeholder';
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.innerHTML = '<div class="gallery-ghost"></div><div class="gallery-ghost-meta"></div>';
      grid.append(placeholder);
    }
  }
  grid.setAttribute('aria-busy', String(galleryLoading || cards.some(({ card }) => card.dataset.ready !== 'true')));
  drawThumbnails(cards).catch(() => { $('#gallery-status').textContent = '絵馬の画像を表示できません。「更新」を押してください。'; });
  $('#more-gallery').hidden = items.length <= visibleCount;
}
async function loadGallery(force = false) {
  if (galleryLoading) { if (force) galleryRefreshQueued = true; renderGallery(); return; }
  if (force) galleryCards.clear();
  galleryLoading = true; $('#refresh-gallery').disabled = true; renderGallery();
  const known = new Map((allItems || []).map(item => [item.id || item, item]));
  const receive = async (items, complete = false) => {
    for (const item of items) known.set(item.id || item, item);
    // Keep already visible wishes while refreshing; the complete result remains authoritative.
    allItems = (complete ? items : [...known.values()]).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    if (document.body.dataset.screen === 'gallery') renderGallery();
    await yieldToInput();
  };
  let failure;
  try {
    await receive(await listEmas({ onPage: receive }), true);
    galleryLoadedAt = Date.now();
  } catch (error) {
    failure = error;
    console.error('gallery load failed', error.code || error.message);
  } finally {
    galleryLoading = false; $('#refresh-gallery').disabled = false;
    if (document.body.dataset.screen === 'gallery') renderGallery();
    if (failure) $('#gallery-status').textContent = '絵馬を読み込めませんでした。表示できた絵馬は残しています。「更新」で再試行できます。';
    if (galleryRefreshQueued) {
      galleryRefreshQueued = false;
      galleryLoadedAt = 0;
      if (document.body.dataset.screen === 'gallery') void loadGallery(true);
    }
  }
}
$('#refresh-gallery').onclick = () => loadGallery(true);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.body.dataset.screen === 'gallery' && Date.now() - galleryLoadedAt > 30000) void loadGallery();
});
$('#more-gallery').onclick = () => { visibleCount += 18; renderGallery(); };

const ritual = new OmikujiDraw();
const effects = new Effects(stored('zuzu_sound') !== 'off');
let currentFortune = null;
function updateSoundButton() {
  const enabled = effects.enabled, button = $('#sound-toggle');
  button.setAttribute('aria-pressed', String(enabled));
  button.setAttribute('aria-label', enabled ? '効果音をオフにする' : '効果音をオンにする');
  button.innerHTML = `<img class="icon" src="assets/icons/${enabled ? 'volume-2' : 'volume-x'}.svg" alt=""><span>${enabled ? '音あり' : '音なし'}</span>`;
}
$('#sound-toggle').onclick = () => {
  effects.setEnabled(!effects.enabled); put('zuzu_sound', effects.enabled ? 'on' : 'off');
  updateSoundButton(); if (effects.enabled) effects.play('choose');
};
updateSoundButton();
function playEffect(name) { if (!$('#omikuji').hidden) effects.play(name); }
const waitForRitual = ms => new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms));
function ritualStep(step) {
  const names = ['choose','shake','open'];
  $$('.fortune-progress li').forEach(li => {
    if (li.dataset.step === step) li.setAttribute('aria-current','step'); else li.removeAttribute('aria-current');
    li.classList.toggle('done', names.indexOf(li.dataset.step) < names.indexOf(step));
  });
}
$$('.fortune-choice').forEach(button => { button.onclick = () => {
  if (!ritual.choose(button.dataset.box)) return;
  $$('.fortune-choice').forEach(choice => { choice.setAttribute('aria-pressed', String(choice === button)); });
  $('#fortune-status').textContent = `${button.querySelector('.box-name').textContent}を選びました。`;
  $('#draw-fortune').disabled = false; playEffect('choose');
}; });
function showFortune(fortune) {
  currentFortune = fortune;
  $('#fortune-stage').hidden = true; $('#fortune-result-wrap').hidden = false;
  $('#fortune-placeholder').hidden = true; $('#fortune-paper').hidden = false; $('#fortune-actions').hidden = false;
  $('#fortune-paper').style.setProperty('--fortune-color', fortune.color);
  $('#fortune-number').textContent = `二〇二七年　第${fortune.number}番`;
  $('#fortune-name').textContent = fortune.name; $('#fortune-title').textContent = fortune.title; $('#fortune-poem').textContent = fortune.message;
  const dl = $('#fortune-details'); dl.replaceChildren();
  fortune.details.forEach(([label, text]) => { const row = document.createElement('div'); row.className = 'fortune-detail'; const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = text; row.append(dt, dd); dl.append(row); });
  const focus = $('#focus-blessing'); focus.replaceChildren(); const title = document.createElement('h4'); title.textContent = `作業運 · ${fortune.focusTitle}`; const message = document.createElement('p'); message.textContent = fortune.focus; const item = document.createElement('p'); item.textContent = `縁起物：${fortune.furniture} ／ 吉色：${fortune.luckyColor}`; focus.append(title, message, item);
}
$('#draw-fortune').onclick = async () => {
  if (!ritual.draw()) return;
  const stage = $('#fortune-stage'), button = $('#draw-fortune');
  button.disabled = true; button.hidden = true;
  $('#fortune-choices').hidden = true; $('#fortune-drawing').hidden = false;
  stage.dataset.phase = ritual.phase; ritualStep('shake');
  $('#fortune-status').textContent = '筒を振っています…';
  $('#fortune-box').classList.add('shaking'); playEffect('shake');
  await waitForRitual(1400); playEffect('shake');
  await waitForRitual(1400);
  $('#fortune-box').classList.remove('shaking');
  $('#fortune-stick-number').textContent = ritual.result.number;
  $('#fortune-box').classList.add('stick-out');
  $('#fortune-status').textContent = '一本、出ました。'; playEffect('slip');
  await waitForRitual(850);
  ritual.settle(); stage.dataset.phase = ritual.phase; ritualStep('open');
  $('#open-fortune').hidden = false;
  $('#fortune-status').textContent = '紙を開いてお確かめください。';
  if (!$('#omikuji').hidden) $('#open-fortune').focus({ preventScroll: true });
};
$('#open-fortune').onclick = async () => {
  if (!ritual.open()) return;
  $('#open-fortune').disabled = true; $('#fortune-stage').dataset.phase = ritual.phase;
  $('#fortune-status').textContent = '開いています…'; playEffect('open');
  await waitForRitual(650);
  ritual.finish(); showFortune(ritual.result);
  document.querySelector('.fortune-drawn-note').textContent = `今回のおみくじ：${ritual.result.name}`;
  $('#fortune-paper').classList.add('unfolding');
  if (!$('#omikuji').hidden) {
    $('#fortune-paper').setAttribute('tabindex','-1'); $('#fortune-paper').focus({ preventScroll:true });
    $('#fortune-result-wrap').scrollIntoView({ behavior: 'smooth', block:'start' });
  }
};
$('#share-fortune').onclick = () => {
  if (!currentFortune) return;
  const text = `ずずノ神社のおみくじは「${currentFortune.name}」でした。\n${currentFortune.title}\n#ずずおみくじ #GOGH`;
  window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SITE_URL)}`, '_blank', 'noopener,noreferrer');
};

// Typeset the fortune into a high-resolution PNG; all copy matches the visible result.
function wrappedText(context, text, x, y, maxWidth, lineHeight) {
  let line = '';
  for (const char of text) {
    if (char === '\n' || (line && !'、。，．！？：；）］｝」』】〉》…'.includes(char) && context.measureText(line + char).width > maxWidth)) {
      context.fillText(line, x, y); y += lineHeight; line = char === '\n' ? '' : char;
    } else line += char;
  }
  if (line) { context.fillText(line, x, y); y += lineHeight; }
  return y;
}
async function fortuneCanvas(fortune) {
  await document.fonts.ready;
  const out = document.createElement('canvas'); out.width = 1000; out.height = 2200;
  const c = out.getContext('2d'); const serif = '"Noto Serif JP", "Noto Serif CJK JP", serif';
  c.fillStyle = '#fffdf6'; c.fillRect(0, 0, out.width, out.height);
  c.strokeStyle = '#cbb38b'; c.lineWidth = 2; c.strokeRect(28, 28, 944, 2144); c.strokeRect(39, 39, 922, 2122);
  c.fillStyle = '#9d4e3e'; c.font = `25px ${serif}`; c.textAlign = 'left'; c.fillText('ずずノ神社', 80, 100); c.textAlign = 'right'; c.fillText('令和九年 初詣', 920, 100);
  c.textAlign = 'center'; c.fillStyle = '#95866e'; c.font = `23px ${serif}`; c.fillText(`二〇二七年　第${fortune.number}番`, 500, 177);
  c.fillStyle = '#463e33'; c.font = `32px ${serif}`; c.fillText('御 神 籤', 500, 235);
  c.fillStyle = fortune.color; c.font = `900 124px ${serif}`; c.fillText(fortune.name, 500, 391);
  c.fillStyle = '#463e33'; c.font = `600 34px ${serif}`; c.fillText(fortune.title, 500, 470);
  c.font = `27px ${serif}`; let y = wrappedText(c, fortune.message, 500, 535, 820, 49) + 18;
  c.strokeStyle = '#dfd3be'; c.beginPath(); c.moveTo(80, y); c.lineTo(920, y); c.stroke(); y += 60;
  c.textAlign = 'left';
  for (const [label, text] of fortune.details) {
    c.fillStyle = fortune.color; c.font = `600 27px ${serif}`; c.fillText(label, 90, y);
    c.fillStyle = '#463e33'; c.font = `26px ${serif}`;
    const next = wrappedText(c, text, 225, y, 660, 43);
    y = Math.max(y + 75, next + 25);
    c.strokeStyle = '#e0d8c9'; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(80, y - 28); c.lineTo(920, y - 28); c.stroke(); c.setLineDash([]);
  }
  y += 12;
  c.fillStyle = '#f0efe3'; c.fillRect(75, y - 10, 850, 260);
  c.fillStyle = '#66705a'; c.font = `600 28px ${serif}`; c.fillText(`作業運 · ${fortune.focusTitle}`, 105, y + 35);
  c.fillStyle = '#463e33'; c.font = `25px ${serif}`; let bottom = wrappedText(c, fortune.focus, 105, y + 88, 790, 40);
  c.font = `23px ${serif}`; bottom = wrappedText(c, `縁起物：${fortune.furniture} ／ 吉色：${fortune.luckyColor}`, 105, bottom + 13, 790, 38);
  c.textAlign = 'center'; c.fillStyle = '#9c8d74'; c.font = `22px ${serif}`; c.fillText('GOGH 非公式ファンサイト', 500, 2080); c.font = `20px ${serif}`; c.fillText('二〇二七年 · ずずノ神社', 500, 2125);
  return out;
}
$('#download-fortune').onclick = async () => {
  if (!currentFortune) return;
  try { await downloadCanvas(await fortuneCanvas(currentFortune), `ずずおみくじ-${SEASON_YEAR}-${currentFortune.name}.png`); toast('保存しました。'); } catch { toast('画像を保存できませんでした。もう一度お試しください。', true); }
};
function navigate() {
  finishStroke();
  const name = location.hash.slice(1), id = ['home','draw','gallery','omikuji','shop'].includes(name) ? name : 'home';
  document.body.dataset.screen = id;
  if (id !== 'omikuji') effects.stop();
  $$('.screen').forEach(section => { section.hidden = section.id !== id; section.classList.toggle('active', section.id === id); });
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === id) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if (id === 'gallery') loadGallery();
  if (id === 'draw') renderDrawing();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('site:navigate', navigate);
setSize(14); renderYearTabs(); renderDrawing(); navigate();
