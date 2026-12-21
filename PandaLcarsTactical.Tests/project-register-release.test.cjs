
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const test=require('node:test');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const execut=process.env.PANDA_BROWSER_EXECUTABLE;
const assets=process.env.LCARS_TEST_WEB_ASSETS||path.resolve(__dirname,'../PandaLcarsTactical/Assets/Web');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf','.webp':'image/webp'};
async function withDashboard(run,{snapshotFile=null,bridge=true}={}){
 const b=await chromium.launch(execut?{executablePath:execut,headless:true}:{channel:'msedge',headless:true});
 try {
  const page=await b.newPage({viewport:{width:1440,height:1000}});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!=='https://panda.local')return r.abort();
   const file=path.resolve(assets,u.pathname.replace(/^\/Web\//,''));
   if(!file.startsWith(assets+path.sep))return r.abort();
   if(file.endsWith('project-register.snapshot.json'))return snapshotFile?r.fulfill({json:snapshotFile}):r.abort();
   try{return await r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return r.fulfill({status:404,body:''});}
  });
  if(bridge)await page.addInitScript(()=>{
   const listeners=new Set();
   window.sent=[];
   window.mode='not_configured';
   window.liveRegister={source:'notion',asOf:new Date().toISOString(),editUrl:'https://app.notion.com/p/aaaaaaaabbbb4ccc8dddeeeeeeeeeeee',projects:[['Testprojekt','Live','0.6.22','0.6.23','Test','https://app.notion.com/p/11111111222243338444555555555555'],['Abgeschlossene App','Abgeschlossen','','','','https://example.invalid/']]};
   window.snapshotRegister=null;
   const sendResult=(m,type,state,data)=>{
    queueMicrotask(()=>{for(const receive of listeners)receive({data:{type,id:m.id,state,data}});});
   };
   window.respondToLive=state=>sendResult(window.sent.findLast(m=>m.type==='projectRegisterRead'),'projectRegisterResult',state,state==='ok'?window.liveRegister:null);
   window.chrome={webview:{
    addEventListener(type,cb){if(type==='message')listeners.add(cb);},
    removeEventListener(type,cb){if(type==='message')listeners.delete(cb);},
    postMessage(m){
     window.sent.push(m);
     if(m.type==='projectRegisterSnapshotRead'){
      sendResult(m,'projectRegisterSnapshotResult',window.snapshotRegister?'ok':'not_configured',window.snapshotRegister);
     }
     if(m.type==='projectRegisterRead'&&window.mode!=='held')window.respondToLive(window.mode);
    }
   }};
  });
  await page.goto('https://panda.local/Web/index.html',{waitUntil:'domcontentloaded'});
  await run(page);
 } finally {await b.close();}
}

test('release UI clears protected rows on access failure and keeps the Notify browser path',()=>withDashboard(async page=>{
  await page.locator('.menu-buttons [data-action="web"]').click();
  await page.getByText('Vollständiges Notion-Register noch nicht verbunden',{exact:true}).waitFor();
  assert.equal(await page.locator('#registryRows button').count(),0);
  await page.getByRole('button',{name:'Notion öffnen'}).click();
  let actions=await page.evaluate(()=>window.sent);
  assert.equal(actions.find(x=>x.type==='openProjectNotion').url,'https://www.notion.so/');
  await page.evaluate(()=>{window.mode='ok'});
  await page.getByRole('button',{name:'Neu laden'}).click();
  await page.getByText('2 von 2 Einträgen',{exact:true}).waitFor();
  assert.equal(await page.locator('#registryRows button').count(),1);
  assert.match(await page.locator('#registrySource').textContent(),/Abruf bestätigt/);
  await page.getByRole('button',{name:'In Arbeit / Test'}).click();
  await page.getByText('1 von 2 Einträgen',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Projektregister in Notion bearbeiten'}).click();
  assert.equal((await page.evaluate(()=>window.sent.filter(m=>m.type==='openProjectNotion').at(-1))).url,'https://app.notion.com/p/aaaaaaaabbbb4ccc8dddeeeeeeeeeeee');
  actions=await page.evaluate(()=>window.sent.filter(x=>x.type==='projectRegisterRead'));
  assert.ok(actions.every(m=>Object.keys(m).sort().join(',')==='id,type'));
  await page.evaluate(()=>{window.mode='network_error'});
  await page.getByRole('button',{name:'Neu laden'}).click();
  await page.getByText(/Letzter bestätigter Abruf .* Netzwerkfehler beim Live-Abruf/).waitFor();
  await page.getByText('1 von 2 Einträgen',{exact:true}).waitFor();
  assert.equal(await page.getByText('Testprojekt',{exact:true}).count(),1);
  await page.evaluate(()=>{window.mode='auth_required'});
  await page.getByRole('button',{name:'Neu laden'}).click();
  await page.getByText('Keine bestätigte Projektliste verfügbar.',{exact:true}).waitFor();
  await page.getByText('Notion-Register: Lesezugang nicht freigegeben',{exact:true}).waitFor();
  assert.equal(await page.getByText('Testprojekt',{exact:true}).count(),0);
  await page.locator('.menu-buttons [data-action="notify"]').click();
  await page.getByRole('button',{name:'PANDA Notify im Browser öffnen'}).click();
  actions=await page.evaluate(()=>window.sent);
  assert.ok(actions.some(x=>x.type==='menu'&&x.action==='notify'));
}));

test('release UI keeps the full local register and refreshes only matching live rows',()=>withDashboard(async page=>{
 const fullRegisterUrl='https://app.notion.com/p/aaaa1111bbbb42228333cccc4444dddd';
 await page.evaluate(fullRegisterUrl=>{
  window.mode='held';
  const formerNameUrl='https://app.notion.com/p/22222222333344448555666666666666';
  window.snapshotRegister={
   source:'snapshot',asOf:'2026-12-21T18:00:00Z',editUrl:fullRegisterUrl,
   projects:[
    ['Testprojekt','Live','0.6.10','','','https://app.notion.com/p/11111111222243338444555555555555'],
    ['Projekt am Link','Planung','0.6.20','','',formerNameUrl],
    ['Nur lokal','In Arbeit','','','Noch offen',null],
    ['MCP Server','Planung','','','',null]
   ]
  };
  window.liveRegister.projects=[
   ['Testprojekt','Live','0.6.26','','Link-Treffer',formerNameUrl],
   ['MCP server','Live','0.6.0','','Namens-Treffer',null],
   ['Nur live','Live','1.0','','',null]
  ];
 },fullRegisterUrl);
 await page.locator('.menu-buttons [data-action="web"]').click();
 await page.getByText('4 von 4 Einträgen',{exact:true}).waitFor();
 await page.getByText(/Notion-Momentaufnahme .* Live-Abruf läuft/).waitFor();
 assert.equal(await page.getByText('0.6.20',{exact:true}).count(),1);
 assert.ok((await page.evaluate(()=>window.sent.filter(m=>m.type==='projectRegisterSnapshotRead')))
  .every(m=>Object.keys(m).sort().join(',')==='id,type'));
 await page.evaluate(()=>window.respondToLive('ok'));
 await page.getByText(/Notion-Momentaufnahme .* 2 live aktualisiert/).waitFor();
 await page.getByText('4 von 4 Einträgen',{exact:true}).waitFor();
 await page.getByRole('row').filter({hasText:'Projekt am Link'}).getByText('0.6.26',{exact:true}).waitFor();
 await page.getByRole('row').filter({hasText:'MCP Server'}).getByText('0.6.0',{exact:true}).waitFor();
 await page.getByRole('row').filter({hasText:'Testprojekt'}).getByText('0.6.10',{exact:true}).waitFor();
 assert.equal(await page.getByText('Nur live',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Projektregister in Notion bearbeiten'}).click();
 assert.equal(await page.evaluate(()=>window.sent.findLast(m=>m.type==='openProjectNotion').url),fullRegisterUrl);

 await page.getByRole('button',{name:'Mit offenem To-do'}).click();
 await page.getByText('3 von 4 Einträgen',{exact:true}).waitFor();
 await page.getByRole('searchbox').fill('lokal');
 await page.getByText('1 von 4 Einträgen',{exact:true}).waitFor();
 await page.getByRole('searchbox').fill('');
 await page.getByRole('button',{name:'Alle Projekte'}).click();
 await page.evaluate(()=>{window.mode='request_timeout'});
 await page.getByRole('button',{name:'Neu laden'}).click();
 await page.getByText(/Notion-Momentaufnahme .* Zeitlimit beim Live-Abruf erreicht/).waitFor();
 await page.getByText('4 von 4 Einträgen',{exact:true}).waitFor();
 assert.equal(await page.getByText('0.6.26',{exact:true}).count(),0);
 await page.evaluate(()=>{window.mode='auth_required'});
 await page.getByRole('button',{name:'Neu laden'}).click();
 await page.getByText(/Notion-Momentaufnahme .* Live-Zugang nicht verfügbar/).waitFor();
 await page.getByText('4 von 4 Einträgen',{exact:true}).waitFor();
}));

test('browser-only staging still accepts its relative register snapshot',()=>withDashboard(async page=>{
 await page.locator('.menu-buttons [data-action="web"]').click();
 await page.getByText('1 von 1 Einträgen',{exact:true}).waitFor();
 await page.getByText('Staging-Projekt',{exact:true}).waitFor();
 await page.getByText(/Notion-Momentaufnahme/).waitFor();
},{bridge:false,snapshotFile:{
 source:'snapshot',asOf:'2026-12-21T18:00:00Z',projects:[['Staging-Projekt','In Arbeit','','','',null]]
}}));
