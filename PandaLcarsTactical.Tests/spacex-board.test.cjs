// Exercises the real 05 navigation and board against a deterministic native
// bridge. Fixtures are confined to this test and never shipped as live data.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), {createHash} = require('node:crypto');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PANDA_ASSETS_ROOT ? path.resolve(process.env.PANDA_ASSETS_ROOT) : path.resolve(__dirname, '../PandaLcarsTactical/Assets');
const qa = path.resolve(__dirname, '../qa'); fs.mkdirSync(qa, {recursive: true});
let browser, page;
const apodUrl='https://assets.science.nasa.gov/content/dam/science/cds/apod/fixture.jpg',apodSource='https://science.nasa.gov/image-article/apod-fixture/';
const initialNow = Date.parse('2026-11-20T20:00:00Z');
const launches = Array.from({length: 10}, (_, i) => ({
  id: `launch-${i}`, name: i ? `Falcon 9 | Starlink Testmission ${i + 1}` : 'Falcon 9 | Testmission Wien',
  net: new Date(initialNow + (i ? i * 86400_000 : 1800_000)).toISOString(), precision: 'minute',
  status: {id: 1, name: 'Go for Launch', abbrev: 'Go', description: 'Test fixture status'},
  rocket: 'Falcon 9 Block 5', pad: 'Space Launch Complex 40', location: 'Cape Canaveral, FL, USA',
  description: 'Testdaten für die Prüfung von Mission, Startort, Datum und Kalenderauswahl.',
  imageUrl: i===1?"https://thespacedevs-prod.nyc3.digitaloceanspaces.com/media/images/test.jpg":null, imageKind: "Missionsmotiv", imageCredit:"Test-Bildnachweis",
  streamUrl: i === 1 ? 'https://x.com/SpaceX/status/123456789' : i === 2 ? 'javascript:alert(1)' : 'https://www.spacex.com/launches/'
}));

(async () => {
  browser = await chromium.launch({headless: true, ...(process.platform === 'win32' ? {channel: 'msedge'} : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  page = await browser.newPage({viewport: {width: 1280, height: 720}}); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let apodMode='image', apodDate='2026-11-20', missionDown=false;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if(url.hostname==='science.nasa.gov'){if(apodMode==='offline')return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:''});return route.fulfill({json:[{date:apodDate,title:'Test Astronomy Picture',media_type:apodMode,hdurl:apodMode==='image'?apodUrl:null,permalink:apodSource,credit:'<a href="https://example.com">Test NASA Credit</a>',copyright:'Test Photographer'}],headers:{'Access-Control-Allow-Origin':'*'}});}
    if(url.hostname==='thespacedevs-prod.nyc3.digitaloceanspaces.com'){if(missionDown)return route.fulfill({status:503,body:''});return route.fulfill({body:fs.readFileSync(path.join(base,'Web/spacex-launch.jpg')),contentType:'image/jpeg'});}
    if(url.hostname==='assets.science.nasa.gov')return route.fulfill({body:fs.readFileSync(path.join(base,'Web/earth-pulse-day.jpg')),contentType:'image/jpeg'});
    if (url.hostname !== 'panda.local') return route.abort();
    const file = path.join(base, decodeURIComponent(url.pathname).replace(/^\//, ''));
    if (!fs.existsSync(file)) return route.fulfill({status: 404, body: ''});
    return route.fulfill({body: fs.readFileSync(file), contentType: ({'.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json', '.wasm': 'application/wasm'})[path.extname(file)] || 'application/octet-stream'});
  });
  await page.addInitScript(now => {
    const RealDate = Date; window.testNow = now;
    window.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [window.testNow])); } static now() { return window.testNow; } };
    const listeners = []; window.testSent = [];
    window.testReply = data => listeners.forEach(listener => listener({data}));
    window.chrome = {webview: {addEventListener: (name, listener) => { if (name === 'message') listeners.push(listener); }, postMessage: message => window.testSent.push(message)}};
  }, initialNow);
  await page.goto('https://panda.local/Web/index.html');
  await page.waitForFunction(() => Boolean(window.pandaSpaceX));
  await page.evaluate(() => document.fonts.ready);
  const dashboardStyle = () => page.evaluate(() => Object.fromEntries(['.dashboard', '.top', '.navigation'].map(selector => {
    const element = document.querySelector(selector), bounds = element.getBoundingClientRect(), style = getComputedStyle(element);
    return [selector, {width:bounds.width, height:bounds.height, font:style.font, color:style.color, background:style.backgroundColor}];
  })));
  const dashboardBeforeBoard = await dashboardStyle();
  const launchReply = async (data = {}) => page.evaluate(data => {
    const requestId = window.testSent.filter(message => message.type === 'spacexLaunches').at(-1).requestId;
    window.testReply({type: 'spacexLaunches', requestId, fetchedAt: new Date(Date.now()).toISOString(), stale: false, error: null, retryAt: null, ...data});
  }, data);
  const telemetryReply = async (data = {}) => page.evaluate(data => {
    const requestId = window.testSent.filter(message => message.type === 'spacexTelemetry').at(-1).requestId;
    window.testReply({type: 'spacexTelemetry', requestId, fetchedAt: new Date(Date.now()).toISOString(), stale: false, error: null, vehicles: [], ...data});
  }, data);
  const refresh = async data => { await page.locator('#sxRefresh').click(); await launchReply(data); };
  const advance = async milliseconds => page.evaluate(milliseconds => { window.testNow += milliseconds; document.dispatchEvent(new Event('visibilitychange')); }, milliseconds);
  const countdownParts = () => page.evaluate(() => ['sxDays','sxHours','sxMinutes','sxSeconds'].map(id => document.getElementById(id).textContent));
  const assertCountdown = async expected => {
    assert.equal(await page.locator('#sxCountdown').getAttribute('data-mode'), 'countdown');
    assert.equal(await page.locator('#sxCountdownDigits').isVisible(), true);
    assert.equal(await page.locator('#sxCountdownState').isVisible(), false);
    assert.deepEqual(await countdownParts(), expected);
  };
  const assertCountdownState = async (mode, expected) => {
    assert.equal(await page.locator('#sxCountdown').getAttribute('data-mode'), mode);
    assert.equal(await page.locator('#sxCountdownDigits').isVisible(), false, mode + ': numeric countdown must be hidden');
    assert.equal(await page.locator('#sxCountdownState').isVisible(), true);
    if (expected !== undefined) assert.equal(await page.locator('#sxCountdownState').textContent(), expected);
  };
  const assertFooterStatus = async (state, content) => {
    const status = page.locator('#sxDataStatus');
    assert.equal(await status.getAttribute('role'), 'status');
    assert.equal(await status.getAttribute('data-state'), state);
    assert.match(await status.textContent(), content);
    const placement = await status.evaluate(element => {
      const board = document.querySelector('#spacexBoard'), footer = board.querySelector('.sx-footer');
      const rect = target => { const r = target.getBoundingClientRect(); return {left:r.left, top:r.top, right:r.right, bottom:r.bottom}; };
      return {inFooter:element.parentElement === footer, first:footer.firstElementChild === element, status:rect(element), board:rect(board), grid:rect(board.querySelector('.sx-grid')), firstCard:rect(board.querySelector('.sx-next')), width:element.clientWidth, scrollWidth:element.scrollWidth, height:element.clientHeight, scrollHeight:element.scrollHeight};
    });
    assert.ok(placement.inFooter && placement.first, 'The complete source status must be the first item in the board footer');
    assert.ok(Math.abs(placement.status.left - placement.firstCard.left) <= 2, 'Source status must align with the bottom-left content edge: ' + JSON.stringify(placement));
    assert.ok(placement.status.top >= placement.grid.bottom - 1 && placement.status.bottom <= placement.board.bottom, 'Source status must stay below the content and inside the board: ' + JSON.stringify(placement));
    assert.ok(placement.scrollWidth <= placement.width + 1 && placement.scrollHeight <= placement.height + 1, 'The source status and timestamp must remain fully readable: ' + JSON.stringify(placement));
  };
  const assertStableClock = async () => {
    const cases = [
      {at:Date.parse('2026-11-20T10:11:11Z'), expected:'11:11:11'},
      ...Array.from({length:60}, (_, second) => ({at:Date.parse('2026-11-20T12:50:00Z') + second * 1000, expected:'13:50:' + String(second).padStart(2, '0')})),
      {at:Date.parse('2026-11-20T12:51:00Z'), expected:'13:51:00'},
      {at:Date.parse('2026-11-20T19:00:00Z'), expected:'20:00:00'},
      {at:Date.parse('2026-11-20T22:59:59Z'), expected:'23:59:59'},
      {at:Date.parse('2026-11-20T23:00:00Z'), expected:'00:00:00'},
      {at:Date.parse('2026-03-29T00:59:59Z'), expected:'01:59:59'},
      {at:Date.parse('2026-03-29T01:00:00Z'), expected:'03:00:00'},
      {at:Date.parse('2026-10-25T00:59:59Z'), expected:'02:59:59'},
      {at:Date.parse('2026-10-25T01:00:00Z'), expected:'02:00:00'}
    ];
    // Traverse clock values while the initial native requests remain pending,
    // then restore time before delivering fixtures. This isolates layout and
    // Vienna formatting from network polling during the large DST date jumps.
    const measurements = await page.evaluate(cases => {
      const originalNow = window.testNow, clock = document.querySelector('#clock');
      const rect = element => { const r = element.getBoundingClientRect(); return {left:r.left, top:r.top, width:r.width, height:r.height}; };
      try {
        return cases.map(test => {
          window.testNow = test.at; document.dispatchEvent(new Event('visibilitychange'));
          const glyphs = [], walker = document.createTreeWalker(clock, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            for (let offset = 0; offset < node.textContent.length; offset++) {
              const character = node.textContent[offset]; if (!/[0-9:]/.test(character)) continue;
              const range = document.createRange(); range.setStart(node, offset); range.setEnd(node, offset + 1);
              const r = range.getBoundingClientRect();
              if (r.width && r.height) glyphs.push({character, centerX:r.left + r.width / 2, centerY:r.top + r.height / 2});
            }
          }
          return {expected:test.expected, value:clock.textContent, dateTime:clock.getAttribute('datetime'), accessible:clock.getAttribute('aria-label'), clock:rect(clock), header:rect(clock.parentElement), glyphs, slots:Array.from(clock.querySelectorAll('span'), rect)};
        });
      } finally {
        window.testNow = originalNow; document.dispatchEvent(new Event('visibilitychange'));
      }
    }, cases);
    const first = measurements[0];
    const equalPosition = (actual, expected, context) => {
      for (const [key, value] of Object.entries(expected)) assert.ok(Math.abs(actual[key] - value) <= 0.25, context + ': ' + key + ' moved from ' + value + ' to ' + actual[key]);
    };
    for (const result of measurements) {
      assert.equal(result.value, result.expected, 'The running clock must keep correct Vienna time across date and DST changes');
      assert.equal(result.glyphs.length, 8, 'All eight clock characters must be visible');
      equalPosition(result.clock, first.clock, result.expected + ' clock bounds');
      equalPosition(result.header, first.header, result.expected + ' clock header bounds');
      result.glyphs.forEach((glyph, position) => equalPosition({centerX:glyph.centerX, centerY:glyph.centerY}, {centerX:first.glyphs[position].centerX, centerY:first.glyphs[position].centerY}, result.expected + ' character ' + position));
    }
    // Glyph centers above also cover the old single text-node clock, which
    // shifts in Oswald despite font-variant-numeric: tabular-nums. Fixed-cell
    // boxes below independently verify that each digit and colon stays put.
    for (const [index, result] of measurements.entries()) {
      assert.equal(result.slots.length, 8);
      result.slots.forEach((slot, position) => equalPosition(slot, first.slots[position], result.expected + ' slot ' + position));
      assert.equal(result.dateTime, new Date(cases[index].at).toISOString());
      assert.match(result.accessible, new RegExp(result.expected));
    }
  };

  await page.locator('[data-action=data]').click();
  await page.waitForFunction(() => document.querySelector('#spacexBoard').open);
  assert.equal(await page.evaluate(() => testSent.filter(message => message.type === 'menu' && message.action === 'data').length), 0, '05 must not launch the old Explorer action');
  assert.equal(await page.evaluate(() => testSent.filter(message => message.type === 'spacexLaunches').length), 1, 'Opening must not duplicate launch requests');
  await assertStableClock();
  await launchReply({launches}); await telemetryReply();
  await assertFooterStatus('fresh', /Startplanung aktuell.*20\.11\.2026, 21:00.*Wien/);
  assert.equal(await page.locator('#sxCalendar button').count(), 10);
  assert.equal(await page.locator('#sxNextName').textContent(), launches[0].name);
  assert.match(await page.locator('#sxNextTime').textContent(), /21:30.*Wien/);
  await assertCountdown(['00','00','30','00']);
  assert.equal(await page.locator('#sxSelectedSummary').isVisible(), false, 'NEXT mission facts are not repeated in the detail card');
  assert.equal(await page.locator('#sxSelectedExtraFacts').isVisible(), false);
  assert.equal(await page.locator('#sxSelectedStatus').isVisible(), true);
  await page.waitForFunction(url=>document.querySelector('#moduleMiniImg').src===url,apodUrl);
  await page.locator('#moduleMiniImg').evaluate(image => image.decode());
  const apodImage = await page.locator('#moduleMiniImg').evaluate(image => ({source:image.currentSrc, width:image.naturalWidth, height:image.naturalHeight, panel:image.parentElement.id}));
  assert.ok(apodImage.source===apodUrl && apodImage.width>0 && apodImage.height>0 && apodImage.panel==='moduleMini','NASA APOD in the lower-left Mission Control tile only');
  assert.match(await page.locator('#moduleMiniText').textContent(), /Test Astronomy Picture.*Test NASA Credit/);
  assert.match(await page.locator('#sxImageKind').textContent(),/Archivbild/);
  assert.equal(await page.locator('#sxLaunchImage').getAttribute('src'),'spacex-launch.jpg');
  await page.locator('#sxApodOpen').click();assert.equal(await page.evaluate(()=>testSent.filter(m=>m.type==='spacexOpenLink').at(-1).url),apodSource);
  const approvedTitlePath = path.join(base, 'Web/spacex-title-approved.png');
  assert.equal(createHash('sha256').update(fs.readFileSync(approvedTitlePath)).digest('hex'), 'bbc4c4e2656a31c20a6b185a014c6c5c0e46c0ed68656e7497d30510c2149726', 'The packaged title must preserve the exact approved image');
  await page.locator('#sxTitleImage').evaluate(image => image.decode());
  const titleImage = await page.locator('#sxTitleImage').evaluate(image => ({source:image.currentSrc, width:image.naturalWidth, height:image.naturalHeight}));
  assert.ok(titleImage.source === 'https://panda.local/Web/spacex-title-approved.png' && titleImage.width > 0 && titleImage.height > 0, 'Approved title must decode from the packaged local asset');
  assert.match(await page.locator('#sxTitle').textContent(), /SPACEX.*MISSION CONTROL/);
  assert.deepEqual(await dashboardStyle(), dashboardBeforeBoard, 'SpaceX styling must not move the shared shell');
  assert.equal(await page.locator('#sxAltitude').textContent(), '—');
  assert.equal(await page.locator('#sxMissionTime').textContent(), '—');
  assert.match(await page.locator('#sxTelemetryNote').textContent(), /keine aktive Starship-Telemetrie/);
  await page.evaluate(now => { window.testNow = now; document.dispatchEvent(new Event('visibilitychange')); }, initialNow - 1000);
  await page.screenshot({path:path.join(qa, 'spacex-board-clock-transition-1280x720.png')});
  await page.evaluate(now => { window.testNow = now; document.dispatchEvent(new Event('visibilitychange')); }, initialNow);
  await page.screenshot({path:path.join(qa, 'spacex-board-1280x720.png')});
  await advance(16_000);
  await telemetryReply({vehicles:[],error:'SpaceX-Telemetrie nicht erreichbar',stale:true});
  assert.match(await page.locator('#sxTelemetryMission').textContent(), /nicht verfügbar/);
  assert.doesNotMatch(await page.locator('#sxTelemetryMission').textContent(), /Keine aktive/);
  assert.match(await page.locator('#sxTelemetryNote').textContent(), /nicht erreichbar/);
  await page.locator('#sxCalendar button').nth(1).click();
  assert.equal(await page.locator('#sxSelectedName').textContent(), launches[1].name);
  assert.equal(await page.locator('#sxLaunchImage').getAttribute('src'),launches[1].imageUrl);
  await page.locator('#sxLaunchImage').evaluate(image=>image.decode());
  assert.match(await page.locator('.sx-image-credit').textContent(),/Test-Bildnachweis/);
  assert.equal(await page.locator('#moduleMiniImg').getAttribute('src'),apodUrl,'Selecting mission changes the mission picture only');
  assert.equal(await page.locator('#sxNextName').textContent(), launches[0].name, 'Selecting another launch must not replace NEXT');
  assert.equal(await page.locator('#sxSelectedSummary').isVisible(), true);
  assert.equal(await page.locator('#sxSelectedExtraFacts').isVisible(), true);
  await page.screenshot({path:path.join(qa, 'spacex-board-selected-1280x720.png')});
  await page.locator('#sxStream').click();
  assert.equal(await page.evaluate(() => testSent.filter(message => message.type === 'spacexOpenLink').at(-1).url), launches[1].streamUrl);
  await page.evaluate(() => testReply({type:'spacexLinkResult', opened:false, message:'Test: Browser nicht erreichbar'}));
  assert.match(await page.locator('#sxStreamNote').textContent(), /Browser nicht erreichbar/);
  await page.locator('#sxCalendar button').nth(2).click(); assert.equal(await page.locator('#sxStream').isDisabled(), true, 'Unsafe stream URL must not open');
  assert.equal(await page.locator('#sxLaunchImage').getAttribute('src'),'spacex-launch.jpg');assert.match(await page.locator('#sxImageKind').textContent(),/Archivbild/);
  await page.locator('#sxSource').click(); assert.equal(await page.evaluate(() => testSent.at(-1).url), 'https://thespacedevs.com/llapi');
  await page.locator('#sxCalendar button').first().click();

  for (const [width, height] of [[1920,1080], [1504,776], [1280,720], [950,590]]) {
    await page.setViewportSize({width, height});
    const layout = await page.locator('#spacexBoard').evaluate(element => { const r = element.getBoundingClientRect(); return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:element.clientWidth, scroll:element.scrollWidth}; });
    assert.ok(layout.left >= 0 && layout.top >= 0 && layout.right <= width + 1 && layout.bottom <= height + 1, JSON.stringify(layout));
    assert.ok(layout.scroll <= layout.width + 1, 'Board must not overflow horizontally: ' + JSON.stringify(layout));
    await assertFooterStatus('fresh', /Startplanung aktuell.*20\.11\.2026, 21:00.*Wien/);
    const titleLayout = await page.locator('.sx-title-art').evaluate(element => {
      const rect = target => { const r = target.getBoundingClientRect(); return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height}; };
      const header = element.closest('.sx-header'), clock = header.querySelector('.sx-header-time');
      return {art:rect(element), header:rect(header), close:rect(header.querySelector('#sxClose')), clock:getComputedStyle(clock).display === 'none' ? null : rect(clock)};
    });
    assert.ok(titleLayout.art.width > 200 && titleLayout.art.height >= 30, 'Approved title must have readable display space: ' + JSON.stringify(titleLayout));
    assert.ok(titleLayout.art.left >= titleLayout.header.left && titleLayout.art.top >= titleLayout.header.top && titleLayout.art.bottom <= titleLayout.header.bottom && titleLayout.art.right <= titleLayout.header.right, 'Title viewport must fit the header without covering clock or return button: ' + JSON.stringify(titleLayout));
    if (width === 1280) {
      const calendar = await page.locator('#sxCalendar').evaluate(element => ({height:element.clientHeight, scroll:element.scrollHeight}));
      assert.ok(calendar.scroll <= calendar.height + 2, 'All ten calendar rows should fit at 1280×720: ' + JSON.stringify(calendar));
      const fonts = await page.evaluate(() => Object.fromEntries(['#sxCalendar .sx-launch-label strong', '#sxCalendar .sx-launch-label > span', '#sxNextRocket', '#sxNextPad'].map(selector => [selector, parseFloat(getComputedStyle(document.querySelector(selector)).fontSize)])));
      for (const [selector, size] of Object.entries(fonts)) assert.ok(size >= 13, 'Readable mission text at 1280×720: ' + selector + ' is ' + size + 'px');
      const countdown = await page.locator('#sxCountdownDigits').evaluate(element => ({width:element.clientWidth, scroll:element.scrollWidth}));
      assert.ok(countdown.scroll <= countdown.width + 1, 'Four countdown fields must fit without horizontal clipping');
      await page.screenshot({path: path.join(qa, 'spacex-board-error-1280x720.png')});
    }
  }
  await page.setViewportSize({width:1280,height:720});

  // After liftoff a mission leaves the future calendar but its stream/details
  // must remain selected and reachable from the recent-mission selector.
  const recent = {...launches[0], net:'2026-11-20T19:59:00Z', status:{id:6,name:'In Flight'}};
  await refresh({launches:launches.slice(1), recentLaunches:[recent]});
  assert.equal(await page.locator('#sxNextName').textContent(), launches[1].name);
  assert.equal(await page.locator('#sxSelectedName').textContent(), recent.name);
  assert.equal(await page.locator('#sxSelectedStatus').textContent(), 'In Flight');
  assert.equal(await page.locator('#sxSelectedSummary').isVisible(), true, 'A recently launched mission remains distinguishable from NEXT');
  assert.equal(await page.locator('#sxRecent').inputValue(), recent.id);
  assert.equal(await page.locator('#sxStream').isDisabled(), false);
  await page.locator('#sxStream').click();
  assert.equal(await page.evaluate(() => testSent.filter(message => message.type === 'spacexOpenLink').at(-1).url), recent.streamUrl);
  await page.locator('#sxCalendar button').first().click();
  await page.locator('#sxRecent').selectOption(recent.id);
  assert.equal(await page.locator('#sxSelectedName').textContent(), recent.name);
  assert.equal(await page.locator('#sxNextName').textContent(), launches[1].name);
  await refresh({launches});

  // Telemetry remains explicitly Starship, even when a Falcon calendar row is selected.
  await advance(16_000);
  const observedAt = new Date(initialNow + 16_000).toISOString();
  await telemetryReply({vehicles:[{id:'SHIP-TEST', observedAt, missionTimeSeconds:180, altitudeKm:50.5, speedKmh:4000, stale:false}, {id:'BOOSTER-TEST', observedAt, missionTimeSeconds:150, altitudeKm:10, speedKmh:1000, stale:false}]});
  assert.match(await page.locator('#sxTelemetryMission').textContent(), /STARSHIP.*SHIP-TEST/);
  assert.equal(await page.locator('#sxAltitude').textContent(), '50,5');
  assert.equal(await page.locator('#sxMissionTime').textContent(), 'T+ 00:03:00');
  assert.equal(await page.locator('#sxVehicle').isVisible(), true);
  await page.screenshot({path:path.join(qa, 'spacex-board-telemetry-1280x720.png')});
  await page.locator('#sxVehicle').selectOption('BOOSTER-TEST'); assert.equal(await page.locator('#sxAltitude').textContent(), '10');
  await page.locator('#sxCalendar button').nth(3).click(); assert.match(await page.locator('#sxTelemetryMission').textContent(), /BOOSTER-TEST/);
  await advance(31_000); assert.equal(await page.locator('#sxAltitude').textContent(), '—'); assert.equal(await page.locator('#sxTelemetryState').textContent(), 'VERALTET');
  await telemetryReply({vehicles:[{id:'SHIP-TEST', observedAt:new Date(initialNow + 47_000).toISOString(), missionTimeSeconds:null, altitudeKm:null, speedKmh:null, stale:false}]});
  assert.equal(await page.locator('#sxAltitude').textContent(), '—', 'Missing telemetry must not become zero');
  assert.equal(await page.locator('#sxMissionTime').textContent(), '—');

  await refresh({launches, fetchedAt:'2026-11-19T20:00:00Z', stale:true});
  await assertCountdownState('stale', '—');
  await assertFooterStatus('stale', /Startplanung veraltet.*19\.11\.2026, 21:00.*Wien/);
  assert.equal(await page.locator('#sxCalendar button').count(), 10, 'Stale cached missions stay inspectable');
  await refresh({launches:[], error:'Quelle offline', stale:true});
  assert.equal(await page.locator('#sxCalendar button').count(), 10, 'Transient failure preserves previous missions');
  assert.match(await page.locator('#sxDataStatus').textContent(), /Quelle offline/);
  await assertFooterStatus('error', /Quelle offline.*Gespeicherter Stand:.*19\.11\.2026, 21:00.*Wien/);
  await page.screenshot({path:path.join(qa, 'spacex-board-footer-error-1280x720.png')});
  await refresh({launches:[{...launches[0], status:{id:5,name:'On Hold'}}]});
  await assertCountdownState('hold', 'HOLD');
  await refresh({launches:[{...launches[0], precision:'day'}]});
  await assertCountdownState('approximate', 'ZEITFENSTER');
  assert.doesNotMatch(await page.locator('#sxNextTime').textContent(), /21:30/);
  await refresh({launches:[{...launches[0], status:{id:8,name:'To Be Confirmed'}}]});
  await assertCountdownState('tentative', 'VORLÄUFIG');
  await refresh({launches:[{...launches[0], net:'2026-11-20T19:59:00Z'}]});
  await assertCountdownState('pending', '—');
  assert.doesNotMatch(await page.locator('#sxCountdownState').textContent(), /T\+/);
  // Four visible values must roll over together and stop at NET, never into T+.
  const nextDay = await page.evaluate(() => new Date(Date.now() + 86_401_000).toISOString());
  await refresh({launches:[{...launches[0], net:nextDay, precision:'second'}]});
  await assertCountdown(['01','00','00','01']);
  await advance(2000); await assertCountdown(['00','23','59','59']);
  const finalSecond = await page.evaluate(() => new Date(Date.now() + 1000).toISOString());
  await refresh({launches:[{...launches[0], net:finalSecond, precision:'second'}]});
  await assertCountdown(['00','00','00','01']);
  await advance(1000); await assertCountdownState('pending', '—');
  await refresh({launches:[{...launches[0], name:'<img src=x onerror="window.xss=true">', description:'<script>window.xss=true</script>'}]});
  assert.equal(await page.locator('#sxSelectedName img').count(), 0); assert.equal(await page.evaluate(() => window.xss), undefined);
  await refresh({launches:[]}); assert.equal(await page.locator('#sxCalendar button').count(), 0); assert.equal(await page.locator('#sxCalendarEmpty').isVisible(), true);
  await refresh({launches:[], error:'HTTP 429 · später erneut versuchen', retryAt:'2026-11-20T21:00:00Z', stale:true});
  await assertCountdownState('empty', '—');
  // APOD video and outage affect only the independent mini tile.
  apodMode='video';apodDate='2026-11-21';await advance(86400000);await page.waitForFunction(()=>document.querySelector('#moduleMiniText').textContent.includes('Video in Quelle'));assert.equal(await page.locator('#moduleMiniImg').getAttribute('src'),'spacex-launch.jpg');
  apodMode='offline';await advance(86400000);await page.waitForFunction(()=>document.querySelector('#moduleMiniText').textContent.includes('Abruf fehlgeschlagen'));
  assert.equal(await page.locator('#sxLaunchImage').getAttribute('src'),'spacex-launch.jpg');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#spacexBoard').evaluate(element => element.open), false);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'tactical', 'Escape returns to Tactical navigation');
  const requestsAtClose = await page.evaluate(() => testSent.filter(message => ['spacexLaunches','spacexTelemetry'].includes(message.type)).length); await advance(600_000);
  assert.equal(await page.evaluate(() => testSent.filter(message => ['spacexLaunches','spacexTelemetry'].includes(message.type)).length), requestsAtClose, 'Hidden board must not poll');
  assert.deepEqual(errors, [], 'No runtime JavaScript errors');
  await browser.close(); console.log('PASS SpaceX board: native navigation, stable clock glyphs and slots across a full minute/hour/midnight/DST, exact approved packaged title, bottom-left fresh/stale/offline source status, packaged artwork, readable 10 Vienna launches, four-field countdown and day rollover, scoped styling, selection, safe streams, Starship freshness/nulls, no invented liftoff, four layouts, keyboard return');
})().catch(async error => {
  console.error(error);
  try { if (page && !page.isClosed()) await page.screenshot({path:path.join(qa, 'spacex-board-failure.png')}); } catch {}
  try { if (browser) await browser.close(); } catch {}
  process.exitCode = 1;
});
