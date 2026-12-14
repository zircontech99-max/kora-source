// اختبار نسخة التثبيت: node tests/pwa.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '../dist/web');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(dir, path.basename(q.url.split('?')[0]) || 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] }); r.end(fs.readFileSync(f));
  });
  await new Promise((res) => server.listen(0, res));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await ctx.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []);
  console.log('  ✓ المتصفح يقبل التطبيق للتثبيت');
  const openSettings = () => page.click('[data-act="settings"]');
  await openSettings(); await page.click('[data-act="install"]');
  assert.ok((await page.textContent('.overlay:last-child .body')).includes('Chrome'));
  console.log('  ✓ تظهر خطوات التثبيت عند عدم توفر نافذة المتصفح');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.prompted = true; }; window.dispatchEvent(e); });
  await openSettings(); await page.click('[data-act="install"]');
  assert.equal(await page.evaluate(() => window.prompted), true);
  console.log('  ✓ الزر يفتح نافذة التثبيت');
  await ctx.setOffline(true);
  server.close(); server.closeAllConnections();
  await page.reload();
  assert.equal(await page.textContent('h1'), 'إدارة المباريات');
  console.log('  ✓ يعمل دون إنترنت');
  assert.deepEqual(errors, []);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
