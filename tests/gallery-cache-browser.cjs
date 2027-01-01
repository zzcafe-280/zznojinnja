const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');const http=require('node:http');const path=require('node:path');
(async()=>{
  let mode='old', appRequests=0, releaseRecords=null, holdRecords=false;
  let records=[{id:'old',authorName:'去年の絵馬',seasonYear:2026,createdAt:{seconds:1767225600},strokes:[]},{id:'new',authorName:'今年の絵馬',seasonYear:2027,createdAt:{seconds:1798761600},strokes:[]}];
  const root=path.resolve('.'),oldApp=fs.readFileSync('app.mjs','utf8').replace(/\?v=20270101-gallery-cache4/g,'').replace("selectedYear === 'archive' || yearOf(item, SEASON_YEAR - 1) === selectedYear", "selectedYear === 'archive' ? yearOf(item, SEASON_YEAR - 1) < SEASON_YEAR : yearOf(item, SEASON_YEAR - 1) === selectedYear");
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/test-add'){
      let text='';for await(const chunk of req)text+=chunk;
      const item={...JSON.parse(text),id:'self',createdAt:{seconds:1798761800}};records.unshift(item);
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id:item.id}));return;
    }
    if(url.pathname==='/test-records'){
      const snapshot=JSON.stringify(records);
      if(holdRecords){holdRecords=false;await new Promise(resolve=>releaseRecords=resolve)}
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(snapshot);return;
    }
    let body,type;
    if(url.pathname==='/app.mjs'){
      if(!url.search)appRequests++;
      body=mode==='old'?oldApp:fs.readFileSync('app.mjs','utf8');type='text/javascript';
    }else if(url.pathname==='/firebase.mjs'){
      body=`export async function listEmas({onPage}={}){const items=await (await fetch('/test-records',{cache:'no-store'})).json();if(onPage)await onPage(items);return items}export async function saveEma(payload){return (await fetch('/test-add',{method:'POST',body:JSON.stringify(payload)})).json()}`;type='text/javascript';
    }else if(url.pathname==='/shop.mjs'){body='';type='text/javascript';}
    else{
      const filename=path.join(root,url.pathname==='/'?'index.html':url.pathname);
      if(!filename.startsWith(root)||!fs.existsSync(filename)){res.writeHead(404);res.end();return}
      body=fs.readFileSync(filename);type=filename.endsWith('.html')?'text/html':filename.endsWith('.mjs')?'text/javascript':filename.endsWith('.css')?'text/css':filename.endsWith('.svg')?'image/svg+xml':'image/png';
      if(filename.endsWith('index.html')&&mode!=='fixed')body=body.toString().replace(/\?v=20270101-gallery-cache4/g,'');
    }
    res.writeHead(200,{'Content-Type':type,'Cache-Control':type==='text/html'?'no-store':'public,max-age=600'});res.end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/#gallery');await page.waitForFunction(()=>!document.querySelector('#refresh-gallery').disabled);
    assert.equal(await page.locator('.gallery-card').count(),1,'old cached code excludes this year');
    mode='updated-same-url';await page.reload();await page.waitForFunction(()=>!document.querySelector('#refresh-gallery').disabled);
    assert.equal(appRequests,1,'browser retained old module for max-age=600');
    assert.equal(await page.locator('.gallery-card').count(),1,'updating server file alone leaves old filter active');
    mode='fixed';await page.reload();await page.waitForFunction(()=>!document.querySelector('#refresh-gallery').disabled);
    assert.equal(await page.locator('.gallery-card').count(),2,'versioned module replaces stale cached code');
    await page.getByText('今年の絵馬',{exact:true}).waitFor();
    records.unshift({id:'newer',authorName:'新しく奉納された絵馬',seasonYear:2027,createdAt:{seconds:1798761700},strokes:[]});
    holdRecords=true;await page.locator('.brand').click();await page.locator('#home a[href="#gallery"]').click();
    await page.waitForFunction(()=>document.querySelector('#refresh-gallery').disabled);
    assert.equal(await page.locator('.gallery-card').count(),2,'keep already-loaded cards during revalidation');
    while(!releaseRecords)await new Promise(resolve=>setTimeout(resolve,10));releaseRecords();
    await page.getByText('新しく奉納された絵馬',{exact:true}).waitFor();
    assert.equal(await page.locator('.gallery-card').count(),3,'re-entry picks up a newly donated current-year wish');
    assert.equal(await page.locator('.gallery-meta span').first().innerText(),'新しく奉納された絵馬');
    await page.waitForFunction(()=>!document.querySelector('#refresh-gallery').disabled);
    releaseRecords=null;holdRecords=true;
    await page.locator('.brand').click();await page.locator('#home a[href="#gallery"]').click();
    while(!releaseRecords)await new Promise(resolve=>setTimeout(resolve,10));
    await page.locator('[data-nav="draw"]').click();
    await page.locator('#author-name').fill('自分の新しい絵馬');
    await page.locator('#strokes-canvas').click({position:{x:100,y:100}});
    await page.locator('#save-ema').click();await page.getByText('奉納しました。',{exact:true}).waitFor();
    releaseRecords();
    await page.getByText('自分の新しい絵馬',{exact:true}).waitFor();
    assert.equal(await page.locator('.gallery-card').count(),3,'saved wish is fetched after an older pending query completes');
    assert.deepEqual(errors,[]);
    console.log('PASS: reproduced 600-second stale-module cache; versioned assets restore current year; returning to gallery refreshes data without dropping existing cards; saving during an older query schedules a fresh read');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
