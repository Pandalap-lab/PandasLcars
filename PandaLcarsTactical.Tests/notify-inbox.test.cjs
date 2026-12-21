const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assets = path.resolve(__dirname, '../PandaLcarsTactical/Assets/Web');

test('06 shows read-only inbox, green unread and safe browser fallback', async () => {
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
      window.inboxRequests = [];
      window.inboxReply = (state, inbox, id = window.inboxRequests.at(-1).id) => {
        listeners.forEach(callback => callback({ data: { type: 'notifyInboxReadResult', id, state, inbox } }));
      };
      window.chrome = { webview: {
        addEventListener(event, callback) { if (event === 'message') listeners.push(callback); },
        postMessage(message) { if (message.type?.startsWith('notifyInbox')) window.inboxRequests.push(message); }
      } };
    });
    await page.goto('https://panda.local/Web/index.html');
    const menu = page.locator('.menu-buttons [data-action="notify"]');
    await menu.click();
    assert.equal(await page.locator('#notifyOpen').isVisible(), true);
    assert.equal(await page.locator('#notifyNative').isHidden(), true);
    await page.evaluate(() => window.inboxReply('not_configured', null, 'unrelated'));
    assert.equal(await page.locator('#notifyNative').isHidden(), true);
    await page.evaluate(() => window.inboxReply('not_configured'));
    await page.locator('#notifyNative').waitFor();
    assert.match(await page.locator('#notifyNativeStatus').textContent(), /nicht eingerichtet/);
    assert.equal(await page.locator('#notifyPair').isHidden(), true);
    assert.equal(await page.locator('#notifyMarkRead').isHidden(), true);

    const refresh = page.locator('#notifyNativeRefresh');
    const messages = [{ sender: 'PANDA Test', title: '<b>Titel</b>', body: '<img src=x> Nachricht', created: Date.UTC(2026, 11, 19, 17, 0) }];
    await refresh.click();
    await page.evaluate(messages => window.inboxReply('ok', { unread: 2, messages }), messages);
    assert.equal(await page.locator('#notifyNativeMessages h4').textContent(), '<b>Titel</b>');
    assert.equal(await page.locator('#notifyNativeMessages img').count(), 0);
    assert.match(await page.locator('#notifyNativeMessages').textContent(), /PANDA Test.*19\.12\.26.*18:00.*Nachricht/s);
    assert.equal(await page.locator('#notifyNativeUnread').textContent(), '2 ungelesen');
    assert.equal(await menu.getAttribute('data-notify-unread'), '2');
    assert.equal(await page.locator('[data-notify-nav-part="label"]').evaluate(el => getComputedStyle(el).fill), 'rgb(103, 214, 148)');
    assert.equal(await page.locator('#notifyOpen').isVisible(), true);

    await refresh.click();
    await page.evaluate(() => window.inboxReply('unavailable'));
    assert.equal(await page.locator('#notifyNativeInbox').isHidden(), true);
    assert.equal(await page.locator('#notifyNativeMessages li').count(), 0);
    assert.equal(await menu.getAttribute('data-notify-unread'), null);

    await refresh.click();
    await page.evaluate(() => window.inboxReply('ok', { unread: 0, messages: [] }));
    assert.equal(await page.locator('#notifyNativeEmpty').isVisible(), true);
    assert.equal(await menu.getAttribute('data-notify-unread'), null);
    assert.deepEqual(await page.evaluate(() => [...new Set(window.inboxRequests.map(x => x.type))]), ['notifyInboxRead']);
  } finally { await browser.close(); }
});
