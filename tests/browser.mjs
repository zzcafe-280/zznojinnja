import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000';
await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined), headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const soundRequests = []; page.on('request', request => { if(request.url().includes('/sounds/') && request.url().endsWith('.mp3')) soundRequests.push(request.url()); });
// No live database writes: exercise the UI against representative old and new documents.
const fixture = [
  { id: 'legacy', authorName: '去年の願い', createdAt: { seconds: Date.parse('2026-01-01T00:00:00Z') / 1000 }, strokes: [{ type: 'pen', color: '#b14d42', widthNorm: .01, points: [{ x: .25, y: .5 }, { x: .75, y: .6 }] }, { type: 'eraser', widthNorm: .02, points: [{ x: .5, y: .5 }, { x: .5, y: .8 }] }] },
  { id: 'undated', strokes: [] },
  { id: 'older', seasonYear: 2025, authorName: '<img src=x onerror=alert(1)>', strokes: [] }
];
const firebaseStub = `let items = ${JSON.stringify(fixture)}; export async function listEmas(){ if(localStorage.getItem('test-list-fail')) throw Error('test offline'); return items; } export async function saveEma(payload){ if(localStorage.getItem('test-save-fail')) throw Error('test permission denied'); const record={...payload,id:'new',createdAt:{seconds:1798761600}}; window.__savedEma=record; items=[record,...items]; return record; }`;
await page.route('**/firebase.mjs*', route => route.fulfill({ contentType: 'text/javascript', body: firebaseStub }));
await page.goto(base); await page.locator('#home-title').waitFor({ state: 'attached' }); await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
await page.locator('#home a[href="#gallery"]').click();
await page.getByText('去年の願い', { exact: true }).waitFor();
assert.equal(await page.getByRole('button', { name: 'これまでの絵馬', exact: true }).getAttribute('aria-pressed'), 'true', 'archive is visible on first entry');
assert.match(await page.locator('#gallery-status').innerText(), /3枚/);
await page.locator('.brand').click();
await page.locator('#home a[href="#draw"]').click();
await page.locator('#strokes-canvas').click({ position: { x: 220, y: 220 } });
await page.waitForTimeout(450);
assert.equal(await page.locator('#undo').isDisabled(), false, 'one-tap stroke is undoable');
assert.equal(await page.locator('#strokes-canvas').evaluate(c => c.getContext('2d').getImageData(440, 440, 1, 1).data[3]), 255, 'a tap draws an opaque dot');
await page.getByRole('button', { name: '元に戻す', exact: true }).click(); await page.waitForTimeout(50);
assert.equal(await page.locator('#strokes-canvas').evaluate(c => c.getContext('2d').getImageData(440, 440, 1, 1).data[3]), 0);
await page.getByRole('button', { name: 'やり直す', exact: true }).click();
await page.locator('#text-tool').click(); await page.locator('#wish-text').fill('今年も、自分のペースで。');
await page.locator('#strokes-canvas').click({ position: { x: 200, y: 270 } });
await page.locator('#author-name').fill('テストの願い'); await page.waitForTimeout(450);
await page.reload(); await page.locator('#undo:not([disabled])').waitFor();
assert.equal(await page.locator('#author-name').inputValue(), 'テストの願い');
await page.screenshot({ path: 'test-results/draw-desktop.png', fullPage: true });
const download = page.waitForEvent('download'); await page.locator('#download-ema').click(); await (await download).saveAs('test-results/ema.png');
await page.evaluate(() => localStorage.setItem('test-save-fail', '1'));
await page.locator('#save-ema').click(); await page.locator('#toast.error').waitFor();
assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('ema_draft_2027_v2')).strokes.length) > 0);
assert.equal(await page.locator('#draw').isVisible(), true);
await page.evaluate(() => localStorage.removeItem('test-save-fail'));
await page.locator('#save-ema').click(); await page.locator('#gallery.active').waitFor();
await page.getByText('テストの願い', { exact: true }).waitFor();
const saved = await page.evaluate(() => window.__savedEma);
assert.equal(saved.seasonYear, 2027); assert.equal(saved.authorName, 'テストの願い'); assert.ok(saved.ownerId); assert.ok(saved.strokes.some(s => s.type === 'text'));
await page.getByRole('button', { name: '2026年', exact: true }).click();
await page.getByText('去年の願い', { exact: true }).waitFor();
assert.match(await page.locator('#gallery-status').innerText(), /2枚/);
await page.getByRole('button', { name: '去年の願いさんの絵馬を大きく見る' }).click(); await page.locator('#ema-dialog[open]').waitFor();
assert.ok(await page.locator('#ema-preview').evaluate(c => c.getContext('2d').getImageData(820, 650, 1, 1).data[3]) > 0, 'old eraser does not erase the wooden background');
await page.getByRole('button', { name: '閉じる', exact: true }).click();
await page.getByRole('button', { name: 'これまでの絵馬', exact: true }).click();
assert.match(await page.locator('#gallery-status').innerText(), /4枚/);
assert.equal(await page.locator('#gallery-grid img').count(), 0, 'author names render as text, not HTML');
await page.screenshot({ path: 'test-results/gallery-desktop.png', fullPage: true });
await page.evaluate(() => localStorage.setItem('test-list-fail', '1'));
await page.locator('#refresh-gallery').click(); await page.getByText(/絵馬を読み込めませんでした/).waitFor();
await page.evaluate(() => localStorage.removeItem('test-list-fail'));
await page.locator('#refresh-gallery').click(); await page.getByText(/4枚/).waitFor();
await page.getByRole('link', { name: 'おみくじ', exact: true }).click();
assert.equal(soundRequests.length, 0, 'no sound starts before the fortune interaction');
assert.equal(await page.locator('#draw-fortune').isDisabled(), true);
await page.locator('[data-box="ume"]').click();
assert.equal(await page.locator('#draw-fortune').isDisabled(), false);
assert.equal(await page.locator('#fortune-paper').isVisible(), false);
const started = Date.now();
await page.locator('#draw-fortune').click();
assert.equal(await page.locator('#fortune-stage').getAttribute('data-phase'), 'shaking');
await page.locator('.brand').click();
await page.locator('#home a[href="#omikuji"]').click();
assert.equal(await page.locator('#fortune-choices').isVisible(), false, 'navigation during the draw cannot choose another box');
assert.equal(await page.locator('#draw-fortune').isVisible(), false);
await page.locator('#open-fortune:visible').waitFor();
assert.ok(Date.now() - started >= 3400, 'normal animation gives the draw time to unfold');
assert.equal(await page.locator('#fortune-paper').isVisible(), false, 'fortune stays concealed until the paper is opened');
await page.screenshot({ path: 'test-results/fortune-sealed-desktop.png', fullPage: true });
await page.locator('#open-fortune').click(); await page.locator('#fortune-paper:visible').waitFor();
assert.equal(await page.locator('.fortune-detail').count(), 10);
const firstResult = await page.locator('#fortune-name').innerText();
await page.getByRole('link', { name:'みんなの絵馬',exact:true }).click();
await page.getByRole('link', { name:'おみくじ',exact:true }).click();
assert.equal(await page.locator('#fortune-name').innerText(), firstResult, 'navigation preserves the draw');
assert.equal(await page.locator('#draw-fortune').isVisible(), false, 'no second draw button is offered');
await page.evaluate(() => { document.querySelector('#draw-fortune').onclick(); document.querySelector('[data-box="matsu"]').onclick(); });
assert.equal(await page.locator('#fortune-name').innerText(), firstResult, 'hidden controls cannot reroll');
assert.equal(new Set(soundRequests).size, 4, 'the four licensed Foley sounds are loaded after interaction');
const audioDurations = await page.evaluate(async () => {
  const audio = new AudioContext();
  try { return await Promise.all(['choose','shake','slip','open'].map(async name => {
    const response = await fetch(`assets/sounds/${name}.mp3`);
    return (await audio.decodeAudioData(await response.arrayBuffer())).duration;
  })); } finally { await audio.close(); }
});
assert.ok(audioDurations.every(duration => duration > 0 && duration < 3), 'every effect decodes as a short audio clip');
await page.locator('#sound-toggle').click();
assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
await page.reload(); await page.locator('.fortune-choice').first().waitFor();
assert.equal(await page.locator('#fortune-paper').isVisible(), false, 'reload starts a fresh draw');
assert.equal(await page.locator('#draw-fortune').isDisabled(), true);
assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false', 'mute preference persists');
await page.screenshot({ path:'test-results/fortune-choices-desktop.png', fullPage:true });
// Each reload permits exactly one draw; all six slips still export the matching PNG.
await page.emulateMedia({ reducedMotion: 'reduce' });
for (const [i, random] of [0, .2, .4, .6, .8, .95].entries()) {
  await page.reload(); await page.locator('.fortune-choice').first().waitFor();
  await page.evaluate(n => { Math.random = () => n; }, random);
  await page.locator('.fortune-choice').nth(i % 3).click();
  await page.locator('#draw-fortune').click(); await page.locator('#open-fortune:visible').waitFor();
  await page.locator('#open-fortune').click(); await page.locator('#fortune-paper:visible').waitFor();
  assert.equal(await page.locator('#fortune-name').innerText(), ['大吉','中吉','小吉','吉','末吉','凶'][i]);
  const fortuneDownload = page.waitForEvent('download'); await page.locator('#download-fortune').click(); await (await fortuneDownload).saveAs(`test-results/fortune-${i}.png`);
}
await page.screenshot({ path: 'test-results/fortune-desktop.png', fullPage: true });
// Pointer capture survives moving outside the drawing surface, and resizing preserves strokes.
await page.goto(`${base}/#draw`); await page.locator('#pen').click(); await page.locator('#strokes-canvas').scrollIntoViewIfNeeded(); const r = await page.locator('#strokes-canvas').boundingBox(); await page.mouse.move(r.x + 100, r.y + 100); await page.mouse.down(); await page.mouse.move(r.x + r.width + 20, r.y + 150); await page.mouse.move(r.x + 200, r.y + 200); await page.mouse.up();
await page.waitForTimeout(400); const countBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('ema_draft_2027_v2')).strokes.length);
const drawingBeforeResize = await page.locator('#strokes-canvas').evaluate(c => c.toDataURL());
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(100);
assert.equal(await page.locator('#strokes-canvas').evaluate(c => c.toDataURL()), drawingBeforeResize, 'resizing preserves every drawing pixel');
await page.waitForTimeout(400); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ema_draft_2027_v2')).strokes.length), countBefore);
await page.screenshot({ path: 'test-results/draw-mobile.png', fullPage: true });
const sectionColours = new Map();
for (const width of [320, 390, 768, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  for (const route of ['home','draw','gallery','omikuji']) {
    await page.goto(`${base}/#${route}`); await page.waitForTimeout(100);
    assert.equal(await page.locator('body').getAttribute('data-screen'), route);
    if (route !== 'home') sectionColours.set(route, await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--section').trim()));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route} must not scroll horizontally at ${width}px`);
  }
}
assert.equal(new Set(sectionColours.values()).size, 3, 'the three sections have distinct colours');
await page.setViewportSize({ width: 390, height: 844 }); await page.goto(`${base}/#omikuji`); await page.reload(); await page.locator('.fortune-choice').first().waitFor(); await page.screenshot({ path:'test-results/fortune-choices-mobile.png',fullPage:true });
await page.goto(base); await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true });
assert.deepEqual(errors, [], 'no uncaught browser errors');
const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const touchPage = await touchContext.newPage();
await touchPage.route('**/firebase.mjs*', route => route.fulfill({contentType:'text/javascript',body:firebaseStub}));
await touchPage.goto(`${base}/#draw`); await touchPage.locator('#strokes-canvas').scrollIntoViewIfNeeded();
const touchRect = await touchPage.locator('#strokes-canvas').boundingBox();
await touchPage.touchscreen.tap(touchRect.x + 80, touchRect.y + 100);
await touchPage.waitForTimeout(450);
assert.equal(await touchPage.locator('#undo').isDisabled(), false, 'a real touchscreen tap draws a dot');
await touchContext.close();
console.log('PASS: drawing, undo/redo, text, draft restore, PNG export, safe save failure, year archives, legacy rendering, gallery recovery, one draw per page, reload reset, concealed reveal, licensed sound decoding, mute, six fortunes, section colours, pointer capture, resizing, four viewport widths');
await browser.close();
