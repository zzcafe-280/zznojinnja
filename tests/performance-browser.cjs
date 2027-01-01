const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const slow = await browser.newPage();
    let release; const gate = new Promise(resolve => { release = resolve; });
    await slow.route('**/app.mjs', async route => { await gate; await route.fulfill({contentType:'text/javascript',body:''}); });
    await slow.goto('http://127.0.0.1:3000/', {waitUntil:'commit'});
    await slow.locator('#home a[href="#draw"]').click();
    assert.equal(await slow.locator('#draw').isVisible(), true, 'navigate before main module downloads');
    await slow.locator('[data-nav="gallery"]').click();
    assert.equal(await slow.locator('#gallery').isVisible(), true);
    release(); await slow.close();

    const page = await browser.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const records = Array.from({length:8},(_,i)=>({id:String(i),authorName:'願い'+i,strokes:[{type:'pen',color:'#b14d42',widthNorm:.02,points:[{x:.2,y:.3},{x:.8,y:.7}]}],...(i===0?{}:{createdAt:{seconds:1767225600}})}));
    await page.route('https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js',r=>r.fulfill({contentType:'text/javascript',body:'export function initializeApp(){return {}}'}));
    const sdk=`const records=${JSON.stringify(records)};
      export const getFirestore=()=>({});export const collection=()=>({});
      export const documentId=()=> '__name__';export const orderBy=()=>({});
      export const limit=n=>({limit:n});export const startAfter=doc=>({after:doc.id});
      export const query=(ref,...c)=>c;
      export async function getDocs(c){
        const after=c.find(x=>x.after!==undefined);let docs;
        if(after){await new Promise(resolve=>window.__releaseTail=resolve);docs=records.slice(6)}
        else docs=records.slice(0,6);
        return {size:docs.length,docs:docs.map(x=>({id:x.id,data:()=>x}))};
      }
      export const addDoc=()=>{throw Error('No writes in this test')};export const serverTimestamp=()=>({});`;
    await page.route('https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js',r=>r.fulfill({contentType:'text/javascript',body:sdk}));
    await page.goto('http://127.0.0.1:3000/');
    await page.locator('#home a[href="#gallery"]').click();
    await page.locator('.gallery-card').nth(5).waitFor();
    await page.waitForFunction(()=>!!window.__releaseTail);
    await page.waitForFunction(()=>document.querySelectorAll('.gallery-card[data-ready="true"]').length===6);
    assert.equal(await page.locator('.gallery-card').count(),6,'first six render while remaining request is pending');
    const first=await page.locator('.gallery-card[data-ready="true"]').first().evaluate(el=>{window.__firstCard=el;return true});assert.ok(first);
    await page.locator('[data-nav="draw"]').click();assert.equal(await page.locator('#draw').isVisible(),true,'drawing screen opens during pending data request');
    await page.locator('[data-nav="gallery"]').click();
    await page.evaluate(()=>window.__releaseTail());
    await page.locator('.gallery-card').nth(7).waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('.gallery-card[data-ready="true"]').length===8);
    assert.ok(await page.evaluate(()=>window.__firstCard.isConnected),'ready cards retained when next page arrives');
    assert.ok((await page.locator('#gallery-grid').innerText()).includes('願い0'),'legacy document missing timestamp is retained');
    assert.equal(await page.locator('.gallery-card canvas').first().getAttribute('width'),'420');
    assert.deepEqual(errors,[]);
    console.log('PASS: navigation during blocked startup, six-at-a-time data, visible before final page, navigation during loading, retained thumbnails, undated legacy records');
  } finally {await browser.close()}
})();
