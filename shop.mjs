const $ = selector => document.querySelector(selector);
const KEY = 'zuzu_shop_draft_v1';
let catalogSha = null;
let published = [], draft = [], files = [], removed = new Set();
const uploads = new Map();
const repo = 'zzcafe-280/zznojinnja';
const branch = location.hostname.endsWith('preview.chatgpt.site') || ['localhost','127.0.0.1'].includes(location.hostname) ? 'feat/shrine-renewal' : 'main';
const api = `https://api.github.com/repos/${repo}`;
async function request(path, method = 'GET', data, token = '') {
 const response = await fetch(api + path, { method, cache:'no-store', headers:{ Accept:'application/vnd.github+json', ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(data ? {'Content-Type':'application/json'} : {}) }, ...(data ? {body:JSON.stringify(data)} : {}) });
 const result = await response.json(); if(!response.ok) throw Error(response.status === 401 || response.status === 403 ? 'GitHubの接続キーと、このリポジトリのContents書き込み権限を確認してください。' : `GitHubで保存できませんでした（${response.status}）。`); return result;
}
function encode(text) { const bytes=new TextEncoder().encode(text);let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary); }
function freeNumbers() { const used=new Set(draft.map(item=>item.number)); for(const name of files) if(/^\d{2,4}\.png$/.test(name)&&!removed.has(name))used.add(name.slice(0,-4));for(const name of uploads.keys())used.add(name.slice(0,-4));const free=[];for(let i=1;free.length<8;i++){const n=String(i).padStart(2,'0');if(!used.has(n))free.push(n);}return free; }
function showFree() { $('#shop-free').textContent='空いている画像名：'+freeNumbers().map(n=>n+'.png').join('、'); }
const message = text => { $('#shop-admin-status').textContent = text; };
export function validateCatalog(value) {
  if (!Array.isArray(value) || value.length > 300) throw Error('一覧は300件までです。');
  const numbers = new Set();
  return value.map(item => {
    const number = String(item.number || '');
    if (!/^\d{2,4}$/.test(number) || numbers.has(number)) throw Error('画像番号は重複しない2〜4桁の数字にしてください。');
    numbers.add(number);
    return { number, name: String(item.name || '').trim().slice(0,80), author: ['atychi','yume'].includes(item.author) ? item.author : '', shareId: String(item.shareId || '').trim().slice(0,200), visible: item.visible !== false };
  });
}
function render(items, preview = false) {
  const grid = $('#shop-grid'); grid.replaceChildren();
  $('#shop-preview-note').hidden = !preview;
  for (const item of items.filter(item => item.visible)) {
    const card = document.createElement('article'); card.className = 'offering';
    const art = document.createElement('div'); art.className = 'offering-art';
    const img = document.createElement('img'); img.src = preview && uploads.has(item.number+'.png') ? 'data:image/png;base64,'+uploads.get(item.number+'.png') : `https://raw.githubusercontent.com/${repo}/${branch}/items/${item.number}.png?v=${Date.now()}`; img.alt = item.name; img.loading = 'lazy';
    img.onerror = () => { img.hidden = true; const missing = document.createElement('span'); missing.className = 'image-pending'; missing.textContent = '画像準備中'; art.append(missing); };
    art.append(img);
    const info = document.createElement('div'); info.className = 'offering-label';
    const name = document.createElement('h2'); name.textContent = item.name || `作品 ${item.number}`;
    const author = document.createElement('p'); author.className = 'offering-author'; author.textContent = item.author ? `${item.author} 作` : '作者名 準備中';
    const id = document.createElement('code'); id.textContent = item.shareId || 'ID 準備中';
    const copy = document.createElement('button'); copy.className = 'copy-id'; copy.textContent = 'IDをコピー'; copy.disabled = !item.shareId;
    copy.onclick = async () => { try { await navigator.clipboard.writeText(item.shareId); copy.textContent = 'コピーしました'; setTimeout(() => { copy.textContent = 'IDをコピー'; }, 1600); } catch { id.focus(); const range=document.createRange();range.selectNodeContents(id);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);copy.textContent='IDを選択しました'; } };
    info.append(name,author,id,copy); card.append(art,info); grid.append(card);
  }
  $('#shop-status').textContent = grid.children.length ? '' : 'ただいま準備中です。';
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { message('下書きを保存できません。設定ファイルを書き出してください。'); } }
function editor() {
  const list = $('#shop-edit-list'); list.replaceChildren(); showFree();
  draft.forEach((item,index) => {
    const row = document.createElement('fieldset'); const legend = document.createElement('legend'); legend.textContent = `${item.number} · ${item.name || '新しい作品'}`; row.append(legend);
    for (const [key,label] of [['number','画像番号'],['name','作品名'],['author','作者'],['shareId','共有ID']]) {
      const wrapper = document.createElement('label'); wrapper.textContent = label;
      const input = document.createElement(key === 'author' ? 'select' : 'input'); if(key === 'author') { for(const value of ['', 'atychi','yume']) {const option=document.createElement('option');option.value=value;option.textContent=value||'選んでください';input.append(option);} } input.value = item[key]; if(key !== 'author') input.maxLength = key === 'shareId' ? 200 : 80; if(key==='number') input.readOnly=true;
      input.oninput = () => { item[key] = input.value; persist(); }; wrapper.append(input); row.append(wrapper);
    }
    const visibleLabel = document.createElement('label'); visibleLabel.className='visibility-label'; const visible = document.createElement('input'); visible.type='checkbox'; visible.checked=item.visible; visible.onchange=()=>{item.visible=visible.checked;persist();};visibleLabel.append(visible,document.createTextNode('公開する'));row.append(visibleLabel);
    for (const [text,offset] of [['↑',-1],['↓',1]]) { const button=document.createElement('button');button.type='button';button.textContent=text;button.setAttribute('aria-label',offset<0?'前へ移動':'後ろへ移動');button.disabled=index+offset<0||index+offset>=draft.length;button.onclick=()=>{[draft[index],draft[index+offset]]=[draft[index+offset],draft[index]];persist();editor();};row.append(button); }
    const remove = document.createElement('button');remove.type='button';remove.textContent='削除';remove.onclick=()=>{if(confirm('この作品と対応するPNGを削除予定にしますか？「全員に公開」でGitHubからも削除します。')){removed.add(item.number+'.png');uploads.delete(item.number+'.png');draft.splice(index,1);persist();editor();}};row.append(remove);const label=document.createElement('label');label.textContent=item.number+'.pngを追加・差し替え';const image=document.createElement('input');image.type='file';image.accept='image/png';image.onchange=async()=>{const file=image.files[0];if(!file)return;if(file.size>8*1024*1024){message('PNGは8MB以下にしてください。');return;}const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10'){message('PNG形式の画像を選んでください。');return;}let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);uploads.set(item.number+'.png',btoa(binary));removed.delete(item.number+'.png');message(item.number+'.pngを保存予定にしました。');showFree();};label.append(image);row.append(label);list.append(row);
  });
}
async function openAdmin() {
 removed=new Set();uploads.clear();
 try { files=(await request('/contents/items?ref='+encodeURIComponent(branch))).filter(file=>file.type==='file').map(file=>file.name); } catch { message('画像の一覧を確認できません。GitHubへの接続後に再度開いてください。'); }
  try { draft=validateCatalog(JSON.parse(localStorage.getItem(KEY)||JSON.stringify(published))); } catch { draft=structuredClone(published); }
  removed=new Set(published.filter(item=>!draft.some(row=>row.number===item.number)).map(item=>item.number+'.png'));
  editor(); message('編集は下書きです。「全員に公開」で設定と画像をまとめてGitHubに保存します。'); $('#shop-admin').showModal();
}
function cover(content) { const image=$('#shop-cover'); image.hidden=false; image.onerror=()=>{image.hidden=true;}; image.src=content?'data:image/png;base64,'+content:`https://raw.githubusercontent.com/${repo}/${branch}/items/entrance.png?v=${Date.now()}`; }
async function init() {
  cover();
  $('#shop-cover-upload').onchange=async event=>{ const file=event.target.files[0];if(!file)return;if(file.size>8*1024*1024){message('PNGは8MB以下にしてください。');return;}const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10'){message('PNGを選んでください。');return;}let data='';for(const byte of bytes)data+=String.fromCharCode(byte);const content=btoa(data);uploads.set('entrance.png',content);cover(content);message('入口イラストを保存予定にしました。「全員に公開」で反映されます。');};
  try { try {const file=await request('/contents/items/catalog.json?ref='+encodeURIComponent(branch));catalogSha=file.sha;const bytes=Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0));published=validateCatalog(JSON.parse(new TextDecoder().decode(bytes)));}catch{} const response=await fetch(new URL('./items/catalog.json',import.meta.url),{cache:'no-cache'});if(!response.ok)throw Error();const fallback=validateCatalog(await response.json());if(!published.length)published=fallback;render(published); }
  catch { $('#shop-status').textContent='一覧を読み込めませんでした。再読み込みしてください。'; }
  let timer=null, pointer=null;
  const dot=$('#shop-admin-dot');
  const cancel=()=>{clearTimeout(timer);timer=null;pointer=null;dot.classList.remove('holding');};
  const start=()=>{if(timer!==null)return;dot.classList.add('holding');timer=setTimeout(()=>{cancel();openAdmin();},10000);};
  dot.addEventListener('pointerdown',event=>{if(!event.isPrimary||event.button!==0)return;event.preventDefault();pointer=event.pointerId;dot.setPointerCapture(pointer);start();});
  dot.addEventListener('pointermove',event=>{if(pointer!==event.pointerId)return;const r=dot.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)cancel();});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])dot.addEventListener(event,cancel);
  dot.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();start();}});dot.addEventListener('keyup',cancel);dot.addEventListener('blur',cancel);window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  $('#close-shop-admin').onclick=()=>$('#shop-admin').close();
  $('#shop-add').onclick=()=>{const next=freeNumbers()[0];draft.push({number:next,name:'',author:'',shareId:'',visible:true});persist();editor();};
  $('#shop-preview').onclick=()=>{try{const valid=validateCatalog(draft);render(valid,true);$('#shop-admin').close();location.hash='shop';}catch(e){message(e.message);}};
  $('#shop-export').onclick=()=>{try{const valid=validateCatalog(draft);const url=URL.createObjectURL(new Blob([JSON.stringify(valid,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='catalog.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);message('catalog.jsonを書き出しました。GitHubのitemsフォルダーに上書きして保存してください。');}catch(e){message(e.message);}};
  $('#shop-import').onchange=async event=>{try{const file=event.target.files[0];if(!file)return;if(file.size>500000)throw Error('ファイルが大きすぎます。');draft=validateCatalog(JSON.parse(await file.text()));persist();editor();message('下書きとして読み込みました。');}catch(e){message(e.message);}event.target.value='';};
  $('#shop-publish').onclick=async()=>{ const button=$('#shop-publish'),token=$('#shop-token').value.trim();if(!token){message('GitHubの接続キーを入力してください。キーはこの画面を閉じると消えます。');return;}button.disabled=true;try{const valid=validateCatalog(draft);const current=await request('/contents/items/catalog.json?ref='+encodeURIComponent(branch),'GET',undefined,token);if(catalogSha&&current.sha!==catalogSha)throw Error('一覧が更新されています。下書きを書き出してから再読み込みしてください。');const ref=await request('/git/ref/heads/'+branch,'GET',undefined,token);const commit=await request('/git/commits/'+ref.object.sha,'GET',undefined,token);const tree=[{path:'items/catalog.json',mode:'100644',type:'blob',content:JSON.stringify(valid,null,2)+'\n'}];for(const [name,content] of uploads){const blob=await request('/git/blobs','POST',{content,encoding:'base64'},token);tree.push({path:'items/'+name,mode:'100644',type:'blob',sha:blob.sha});}for(const name of removed)if(files.includes(name))tree.push({path:'items/'+name,mode:'100644',type:'blob',sha:null});const nextTree=await request('/git/trees','POST',{base_tree:commit.tree.sha,tree},token);const nextCommit=await request('/git/commits','POST',{message:'授与所の一覧と画像を更新',tree:nextTree.sha,parents:[ref.object.sha]},token);const latest=await request('/git/ref/heads/'+branch,'GET',undefined,token);if(latest.object.sha!==ref.object.sha)throw Error('ほかの更新がありました。ページを再読み込みしてから保存してください。');await request('/git/refs/heads/'+branch,'PATCH',{sha:nextCommit.sha,force:false},token);try{catalogSha=(await request('/contents/items/catalog.json?ref='+encodeURIComponent(branch),'GET',undefined,token)).sha;}catch{}published=valid;draft=structuredClone(valid);removed.clear();uploads.clear();persist();render(published);$('#shop-token').value='';message('GitHubへ保存しました。全員の一覧に反映されます。画像の配信は少し時間がかかる場合があります。');}catch(e){message(e.message);}finally{button.disabled=false;}};
  $('#shop-admin').addEventListener('close',()=>{$('#shop-token').value='';});
  $('#shop-reset').onclick=()=>{if(confirm('下書きを公開中の一覧に戻しますか？')){draft=structuredClone(published);removed.clear();uploads.clear();persist();editor();render(published);}};
}
if(typeof document!=='undefined') init();
