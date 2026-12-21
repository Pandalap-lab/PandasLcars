const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const web = path.resolve(__dirname, '../PandaLcarsTactical/Assets/Web');
const draftMarker = 'LCARS-DRAFT-TEST';
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const rectangles = page => page.locator('#pandaIntelligence, #pandaIntelligence .pi-register, #pandaIntelligence .pi-heading, #pandaIntelligence .pi-secondary, .dashboard > footer, .top, .navigation').evaluateAll(elements => elements.map(el => {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  return [box.x,box.y,box.width,box.height,style.borderRadius,style.backgroundColor];
}));
async function open(browser, viewport) {
  const page = await browser.newPage({viewport, reducedMotion:'reduce'});
  page.errors = [];
  page.foreign = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'panda.local') {
      page.foreign.push({url:url.href,method:route.request().method()});
      return route.fulfill({status:503, body:''});
    }
    const filename = path.resolve(web, '.' + decodeURIComponent(url.pathname));
    if (!filename.startsWith(web + path.sep) || !fs.existsSync(filename) || !fs.statSync(filename).isFile()) return route.fulfill({status:404, body:''});
    return route.fulfill({body:fs.readFileSync(filename), contentType:types[path.extname(filename)] || 'application/octet-stream'});
  });
  await page.addInitScript(() => {
    window.testMessages=[]; window.testNotionState='ok'; const listeners=[];
    window.chrome={webview:{addEventListener(name,cb){if(name==='message')listeners.push(cb);},removeEventListener(name,cb){const i=listeners.indexOf(cb);if(i>=0)listeners.splice(i,1);},postMessage(msg){
      window.testMessages.push(msg);
      if(msg.type!=='notionProjectRead')return;
      const project={title:'LCARS Dashboard',status:'SYNTHETISCH',nextStep:('Langer deutscher synthetischer Testtext ohne private Felder. ').repeat(17),source:'https://app.notion.com/p/11111111111111111111111111111111',fetchedAt:new Date().toISOString()};
      queueMicrotask(()=>listeners.forEach(cb=>cb({data:{type:'notionProjectResult',id:msg.id,state:window.testNotionState,project:window.testNotionState==='ok'?project:null}})));
    }}};
  });
  await page.goto('https://panda.local/index.html', {waitUntil:'domcontentloaded'});
  await page.locator('[data-action="web"]').click();
  await page.waitForFunction(() => window.pandaNavigation?.view === 'web');
  await page.locator('#pandaIntelligence .pi-secondary summary').click();
  await page.evaluate(() => document.fonts.ready);
  return page;
}
(async () => {
  const executablePath = process.env.PANDA_CHROMIUM || undefined;
  const channel = !executablePath && process.platform === 'win32' ? 'msedge' : undefined;
  const browser = await chromium.launch({executablePath, channel, headless:true, args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for (const viewport of [{width:1024,height:600},{width:1280,height:720},{width:1920,height:1080}]) {
      const actual = await open(browser,viewport);
      assert.match(await actual.locator('#piHistory').innerText(),/bleiben in dieser Sitzung/);
      await actual.waitForFunction(()=>document.querySelector('#piProjectStatus').textContent==='SYNTHETISCH');
      assert.match(await actual.locator('#piProjectNext').innerText(),/Langer deutscher synthetischer Testtext/);
      assert.match(await actual.locator('#piProjectSource').innerText(),/Notion/);
      assert.equal(await actual.locator('#piProjectSource').getAttribute('title'),'https://app.notion.com/p/11111111111111111111111111111111');
      assert.equal(await actual.locator('#piNotionState').getAttribute('data-state'),'ok');
      const layout = await rectangles(actual);
      if (viewport.height === 600) {
        assert.equal(await actual.locator('#piProjectNext').evaluate(node => node.scrollHeight > node.clientHeight || node.closest('.pi-secondary').scrollHeight > node.closest('.pi-secondary').clientHeight),true);
      }
      for (const [x,y,width,height] of layout) {
        assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0);
        assert.ok(x + width <= viewport.width + 1 && y + height <= viewport.height + 1);
      }
      assert.equal(await actual.evaluate(()=>window.testMessages.filter(m=>m.type==='notionProjectRead').length),1);
      const foreign = actual.foreign.length;
      const input = actual.locator('#piPrompt');
      await actual.locator('#piIdea').click();
      assert.match(await input.inputValue(),/Projekt:[\s\S]*Nächster Schritt:/);
      const draftText = `${draftMarker} <b>nur Text</b>`;
      await input.fill(draftText);
      await actual.locator('#piIdea').click();
      assert.equal(await input.inputValue(),draftText);
      await actual.locator('#piForm button[type=submit]').click();
      assert.equal(await actual.locator('#piActivity').innerText(),'1 Entwurf');
      assert.match(await actual.locator('.pi-draft').textContent(),/<b>nur Text<\/b>/);
      assert.equal(await actual.locator('.pi-draft b').count(),0);
      assert.ok(actual.foreign.slice(foreign).every(request => ['GET','HEAD'].includes(request.method) &&
        !request.url.includes(draftMarker)));
      assert.equal(await actual.evaluate(marker => JSON.stringify(window.testMessages).includes(marker),draftMarker),false);
      assert.equal(await actual.evaluate(() => window.testMessages.filter(m=>m.type==='notionProjectRead').length),1);
      await actual.keyboard.press('Escape');
      await actual.waitForFunction(() => window.pandaNavigation.view === 'tactical');
      await actual.locator('[data-action="web"]').click();
      assert.equal(await actual.locator('.pi-draft').count(),1);
      await actual.locator('#piClear').click();
      assert.equal(await actual.locator('.pi-draft').count(),0);
      assert.equal(await actual.locator('#piActivity').innerText(),'0 Entwürfe');
      for(const state of ['auth_required','auth_expired','forbidden','offline']){
        await actual.keyboard.press('Escape');
        await actual.waitForFunction(()=>window.pandaNavigation.view==='tactical');
        await actual.evaluate(s=>window.testNotionState=s,state);
        await actual.locator('[data-action="web"]').click();
        await actual.waitForFunction(()=>document.querySelector('#piProjectNext').textContent==='Kein bestätigter Projektabruf');
        assert.equal(await actual.locator('#piProjectSource').getAttribute('title'),'');
        assert.equal(await actual.locator('#piNotionState').getAttribute('data-state'),state);
        assert.deepEqual(await rectangles(actual),layout,'Failure must preserve geometry');
      }
      assert.deepEqual(actual.errors,[]);
      console.log('PASS',viewport,'geometry, offline disclosure, draft/template/reset, no outbound draft, navigation');
      await actual.close();
    }
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
