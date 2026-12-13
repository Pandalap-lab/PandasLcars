const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const assets=process.env.PANDA_ASSETS_ROOT?path.resolve(process.env.PANDA_ASSETS_ROOT):path.resolve(__dirname,'../PandaLcarsTactical/Assets');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.wasm':'application/wasm'};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PANDA_CHROMIUM?{executablePath:process.env.PANDA_CHROMIUM}:(process.platform==='win32'?{channel:'msedge'}:{})),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname!=='panda.local')return route.abort();const f=path.resolve(assets,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(assets+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'});});
  await page.addInitScript(()=>{window.chrome={webview:{addEventListener(){},postMessage(){}}};});
  await page.goto('https://panda.local/Web/index.html');
  await page.waitForFunction(()=>typeof viewer!=='undefined'&&viewer?.scene?.canvas&&window.pandaNavigation?.view==='tactical'&&document.querySelector('#earth').getAttribute('aria-pressed')==='true');
  await page.evaluate(()=>{viewer.camera.cancelFlight();stopSmoothZoom();viewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(12,25,26000000)});setEarthMode(true);setEarthRotation(true);});
  const box=await page.locator('#globe canvas').boundingBox();
  assert(box&&box.width>100,'Tactical canvas present');
  const angle=()=>page.evaluate(()=>viewer.camera.positionCartographic.longitude);
  const start=await angle();
  const deadline=await page.evaluate(()=>earthMotion.resumeAt);
  for(let i=0;i<10;i++){await page.mouse.move(box.x+30+i*13,box.y+40+i*5);await page.waitForTimeout(100);}
  const state=await page.evaluate(()=>({resumeAt:earthMotion.resumeAt,holding:earthMotion.holding}));
  assert.equal(state.resumeAt,deadline,'Hover must never prolong pause');assert.equal(state.holding,false);assert(Math.abs(await angle()-start)>0.005,'Globe rotates while mouse moves without button');
  // Actual manipulation may still pause, and must resume after 15 seconds.
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.5+8,box.y+box.height*.5+3,{steps:3});
  assert(await page.evaluate(()=>earthMotion.holding),'drag is held');
  await page.mouse.up();await page.waitForFunction(()=>!earthMotion.holding);
  const resume=await page.evaluate(()=>({remaining:earthMotion.resumeAt-performance.now(),deadline:earthMotion.resumeAt}));
  assert(resume.remaining>12000&&resume.remaining<=15000,'actual drag starts 15 second pause');
  // Duplicate and genuine hover events cannot prolong pause.
  await page.mouse.move(box.x+50,box.y+90);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(()=>earthMotion.resumeAt),resume.deadline);
  await page.waitForFunction(()=>performance.now()>=earthMotion.resumeAt,{},{timeout:20000});
  const before=await angle();await page.waitForTimeout(750);assert(Math.abs(await angle()-before)>0.003,'Tactical rotates again after drag');
  // Missed release: native zero-button event must clear held pointer.
  await page.evaluate(()=>earthMotion.pointerDown(performance.now(),{pointerId:91,pointerType:'mouse',buttons:1}));
  assert(await page.evaluate(()=>earthMotion.holding));
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:91,pointerType:'mouse',buttons:0,clientX:60,clientY:60})));
  assert.equal(await page.evaluate(()=>earthMotion.holding),false);
  const button=page.locator('#earth');assert.equal(await button.count(),1);
  const bounds=await button.boundingBox();await page.locator('#layers').focus();await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'earth');
  assert(await button.evaluate(n=>n.matches(':focus-visible')));
  assert.equal(await button.evaluate(n=>getComputedStyle(n).outlineOffset),'-3px');
  assert.deepEqual(await button.boundingBox(),bounds,'inset focus outline does not change size or position');
  assert.deepEqual(errors,[]);
  console.log('PASS: Tactical rotates during mouse hover, real map drag pauses, automatic 15 sec restart, missed pointerup recovered, one EARTH button and inset keyboard focus');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
