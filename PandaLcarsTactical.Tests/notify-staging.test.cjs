const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const assets = path.resolve(__dirname, '../PandaLcarsTactical/Assets/Web');

test('06 Notify shows pairing and inbox only after a staging host reply', async () => {
  const browser = await chromium.launch(process.env.PANDA_BROWSER_EXECUTABLE ? { executablePath: process.env.PANDA_BROWSER_EXECUTABLE, headless: true } : { channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://panda.local') return route.abort();
      const local = path.join(assets, url.pathname.replace(/^\/Web\//, ''));
      const type = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css' }[path.extname(local)];
      try { await route.fulfill({ contentType: type, body: await fs.readFile(local) }); }
      catch { await route.fulfill({ status: 404, body: '' }); }
    });
    await page.addInitScript(() => {
      const listeners = [];
      window.notifyRequests = [];
      window.notifyReply = (request, state, inbox, id = request.id) => {
        listeners.forEach(callback => callback({ data: { type: 'notifyStagingResult', id, state, inbox } }));
      };
      window.chrome = { webview: {
        addEventListener(event, callback) { if (event === 'message') listeners.push(callback); },
        postMessage(message) { if (message.type?.startsWith('notifyStaging')) window.notifyRequests.push(message); }
      } };
    });
    await page.goto('https://panda.local/Web/index.html');
    const menu = page.locator('.menu-buttons [data-action="notify"]');
    await menu.click();
    await page.locator('#notifyOpen').waitFor();
    const label = page.locator('[data-notify-nav-part="label"]');
    const number = page.locator('[data-notify-nav-part="number"]');
    const box = await label.boundingBox();
    assert.ok(box);
    const fill = item => item.evaluate(el => getComputedStyle(el).fill);
    assert.equal(await fill(label), 'rgb(237, 120, 154)');
    assert.equal(await page.locator('#notifyStaging').isHidden(), true);
    await page.evaluate(() => window.notifyReply(window.notifyRequests.at(-1), 'pair', null, 'unrelated'));
    assert.equal(await page.locator('#notifyStaging').isHidden(), true);
    await page.evaluate(() => window.notifyReply(window.notifyRequests.at(-1), 'pair'));
    await page.locator('#notifyPair').waitFor();
    assert.equal(await page.locator('#notifyOpen').isHidden(), true);

    const code = page.locator('#notifyPair [name=code]');
    await code.fill('incorrect-test-value');
    await page.locator('#notifyPair button').click();
    assert.equal(await code.inputValue(), '');
    await page.evaluate(() => window.notifyReply(window.notifyRequests.at(-1), 'invalidCode'));
    assert.match(await page.locator('#notifyStagingStatus').textContent(), /ungültig/);

    await code.fill('synthetic-stage-value');
    await page.locator('#notifyPair button').click();
    const pair = await page.evaluate(() => window.notifyRequests.at(-1));
    assert.equal(pair.type, 'notifyStagingPair');
    assert.equal(pair.slot, 4);
    assert.equal(pair.code, 'synthetic-stage-value');
    const messages = [{ id: 2, sender: 'Fixture', title: '<b>Plain title</b>', body: 'Test body', created: 0 }];
    await page.evaluate(messages => window.notifyReply(window.notifyRequests.at(-1), 'ok', { unread: 2, messages }), messages);
    await page.locator('#notifyInbox').waitFor();
    assert.equal(await page.locator('#notifyMessages h4').textContent(), '<b>Plain title</b>');
    assert.equal(await page.locator('#notifyMessages h4 b').count(), 0);
    assert.equal(await page.locator('#notifyUnread').textContent(), '2 ungelesen');
    assert.equal(await menu.getAttribute('data-notify-unread'), '2');
    assert.equal(await fill(label), 'rgb(103, 214, 148)');
    assert.equal(await fill(number), 'rgb(237, 120, 154)');
    assert.deepEqual(await label.boundingBox(), box);
    assert.match(await menu.getAttribute('aria-label'), /2 ungelesen/);
    await page.locator('.menu-buttons [data-action="web"]').click();
    assert.equal(await fill(label), 'rgb(103, 214, 148)');
    assert.equal(await fill(number), 'rgb(103, 214, 148)');
    await menu.click();
    await page.evaluate(messages => window.notifyReply(window.notifyRequests.at(-1), 'ok', { unread: 2, messages }), messages);

    await page.locator('#notifyMarkRead').click();
    assert.deepEqual(await page.evaluate(() => window.notifyRequests.at(-1).ids), [2]);
    await page.evaluate(messages => window.notifyReply(window.notifyRequests.at(-1), 'ok', { unread: 0, messages }), messages);
    assert.equal(await menu.getAttribute('data-notify-unread'), null);
    assert.equal(await page.locator('#notifyMarkRead').isDisabled(), true);
    assert.equal(await fill(label), 'rgb(237, 120, 154)');
    assert.deepEqual(await label.boundingBox(), box);
    await page.locator('#notifyRefresh').click();
    await page.evaluate(messages => window.notifyReply(window.notifyRequests.at(-1), 'ok', { unread: 2, messages }), messages);
    assert.equal(await fill(label), 'rgb(103, 214, 148)');
    await page.locator('#notifyRefresh').click();
    await page.evaluate(() => window.notifyReply(window.notifyRequests.at(-1), 'unavailable'));
    assert.equal(await menu.getAttribute('data-notify-unread'), null);
    await page.locator('.menu-buttons [data-action="web"]').click();
    assert.equal(await fill(label), 'rgb(119, 159, 253)');
    assert.equal(await fill(number), 'rgb(119, 159, 253)');
    await menu.click();
    await page.evaluate(messages => window.notifyReply(window.notifyRequests.at(-1), 'ok', { unread: 1, messages }), messages);
    assert.equal(await fill(label), 'rgb(103, 214, 148)');
    await page.locator('#notifyRefresh').click();
    await page.evaluate(() => window.notifyReply(window.notifyRequests.at(-1), 'expired'));
    await page.locator('#notifyPair').waitFor();
    assert.equal(await page.locator('#notifyInbox').isHidden(), true);
  } finally { await browser.close(); }
});
