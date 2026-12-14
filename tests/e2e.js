// اختبار شامل في متصفح فعلي مع ساعة وهمية: node tests/e2e.js
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
const url = 'file://' + path.join(__dirname, '../dist/kora.html');
const shots = process.env.SHOTS;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1, permissions: [] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_/.test(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date('2026-12-14T20:15:00') });
  await page.goto(url);
  const state = () => page.evaluate(() => K.state);
  const act = (a, extra = '') => page.click(`[data-act="${a}"]${extra} >> visible=true`);
  const text = (s) => page.textContent(s);
  const run = (ms) => page.clock.runFor(ms);
  const jump = async (ms) => { await page.clock.fastForward(ms); await run(400); };
  const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
  const ok = (s) => console.log('  ✓ ' + s);

  await shot('0-idle');
  // تنبيه من قالب وحدث مخصص قبل البدء
  await act('templates'); await act('run-tpl', '[data-id="a5"] >> nth=0');
  await act('templates'); await act('run-tpl', '[data-id="a2e"] >> nth=0');
  await act('templates'); await act('run-tpl', '[data-id="a2e"] >> nth=0');
  assert.equal((await state()).alerts.length, 2); ok('لا يتكرر تفعيل نفس التنبيه');
  await act('start');
  await jump(60000);
  assert.equal(await text('#clockMain'), '01:00');
  await act('goal', '[data-team="0"]');
  await page.fill('#scorerBar input', 'أحمد'); await page.click('#scorerBar form button');
  assert.equal((await state()).match.goals[0].scorer, 'أحمد'); ok('هدف مع اسم المسجل وتوقيته');

  // توقف 95 ثانية: المؤقت الأساسي يستمر
  await act('stoppage', '.big');
  await jump(95000);
  assert.equal(await text('#lostNow'), '01:35');
  assert.equal(await text('#clockMain'), '02:35');
  await shot('1-stopped');
  await act('stoppage', '.big');
  assert.equal(await text('#lostTotal'), '01:35'); ok('الوقت المهدر 1:35 والمؤقت لم يتوقف');

  // عداد مرتبط باللعب وآخر مستقل
  await act('timer-new'); await page.fill('[name="name"]', 'إيقاف لاعب'); await page.fill('[name="min"]', '2'); await page.check('[name="followPlay"]'); await page.click('.overlay form button.btn.primary');
  await act('run-tpl', '[data-id="t30"]');
  await act('stoppage', '.big'); await jump(40000); await act('stoppage', '.big');
  let s = await state();
  const follow = s.timers.find((t) => t.name === 'إيقاف لاعب');
  const free = s.timers.find((t) => t.name === 'عداد 30 ثانية');
  assert.equal(free.status, 'done');
  assert.ok(follow.status === 'running' && follow.accumMs < 2000); ok('العداد المرتبط توقف مع اللعب، والمستقل انتهى في موعده');
  assert.equal((await state()).match.stoppages.length, 2);
  assert.equal(await text('#lostTotal'), '02:15');

  // إيقاف المباراة بالكامل يجمّد كل شيء
  const before = await text('#clockMain');
  await act('pause'); await jump(600000);
  assert.equal(await text('#clockMain'), before); await act('pause'); ok('الإيقاف الكامل يجمّد المؤقت');

  // إعادة تحميل الصفحة وغياب طويل: الوقت صحيح والتنبيه لا يتكرر
  const el0 = await page.evaluate(() => K.time.elapsed(K.state.match, Date.now()));
  await page.reload(); await run(400);
  await page.clock.fastForward(200000); await run(600);
  const el1 = await page.evaluate(() => K.time.elapsed(K.state.match, Date.now()));
  assert.ok(Math.abs(el1 - el0 - 200000) < 3000, 'drift ' + (el1 - el0));
  s = await state();
  assert.equal(s.match.log.filter((e) => e.text === 'تنبيه: بعد 5 دقائق').length, 1);
  assert.equal(s.match.goals.length, 1); ok('الحالة تُستعاد بعد التحديث والتنبيه مرة واحدة');

  // تراجع
  await act('goal', '[data-team="1"]'); await page.click('#scorerBar [data-act="undo"]');
  assert.equal((await state()).match.goals.length, 1); ok('التراجع عن هدف');
  await act('pause'); await jump(30000); await act('undo', ' >> nth=0');
  assert.equal((await state()).match.status, 'running'); ok('التراجع عن إيقاف بالخطأ يحتسب الوقت');

  // نهاية الوقت الأساسي، اقتراح بدل الضائع، ولا إضافة تلقائية
  let el = await page.evaluate(() => K.time.elapsed(K.state.match, Date.now()));
  await jump(900000 - el + 2000);
  assert.equal((await state()).match.injurySec, 0);
  assert.equal(await page.locator('#suggest [data-act="set-injury"]').count(), 2);
  assert.ok((await text('#suggest')).includes('دقيقتان') && (await text('#suggest')).includes('3 دقائق'));
  await shot('2-suggest');
  await act('set-injury', ' >> nth=0');
  assert.equal((await state()).match.injurySec, 120);
  await jump(121000);
  s = await state();
  const logs = s.match.log.map((e) => e.text);
  for (const w of ['انتهاء الوقت الأساسي', 'بداية الوقت بدل الضائع', 'انتهاء الوقت بدل الضائع', 'تنبيه: قبل النهاية بدقيقتين']) assert.equal(logs.filter((x) => x === w).length, 1, w);
  ok('الاقتراحان 2 و3، ونهاية الوقتين مسجلة مرة واحدة');
  await shot('3-over');

  await act('end'); await act('confirm-yes');
  assert.equal((await state()).match.status, 'finished');
  await act('toggle-report');
  assert.ok((await text('#repBody')).includes('فترات التوقف'));
  await shot('4-report');

  // ضربات الجزاء: حسم مبكر وموت مفاجئ
  await page.evaluate(() => window.scrollTo(0, 0));
  await act('pens', '.btn');
  await act('pen-count', '[data-n="3"]');
  const kick = (t, okk) => act('pen-kick', `[data-team="${t}"][data-ok="${okk}"]`);
  for (const [t, o] of [[0, 1], [1, 1], [0, 1], [1, 1], [0, 1], [1, 1]]) await kick(t, o);
  assert.ok((await text('.overlay .body')).includes('ركلات إضافية'));
  await kick(0, 1); await kick(1, 0);
  assert.ok((await text('.winner')).includes('الأبيض'));
  assert.equal(await page.locator('[data-act="pen-kick"]:enabled').count(), 0);
  await shot('5-pens');
  await act('close'); ok('ركلات الجزاء والإضافية');
  assert.deepEqual(await page.evaluate(() => K.time.score(K.state.match)), [1, 0]); ok('نتيجة الجزاء مستقلة');

  // القرعة بلا تكرار
  await act('draw'); await act('draw-group', '[data-id="dstart"]');
  const start = (await state()).draws.find((d) => d.id === 'dstart');
  assert.deepEqual(start.items.map((x) => x.off), [false, false, false, true]);
  for (let i = 0; i < 3; i++) { await act('draw-go'); await run(1500); assert.notEqual((await state()).draws.find((d) => d.id === 'dstart').last[0], 3); }
  await shot('12-start');
  await act('draw-group', '[data-id="dnames"]');
  const seen = [];
  for (let i = 0; i < 2; i++) { await act('draw-go'); await run(1500); seen.push(...(await state()).draws.find((d) => d.id === 'dnames').last); }
  assert.equal(new Set(seen).size, 10);
  await shot('6-draw');
  await act('draw-new'); await page.fill('[name="name"]', 'مخصصة'); await page.fill('#drawItems', 'أ\nب\nج'); await page.click('.overlay form button.btn.primary');
  await act('draw-go'); await run(1500);
  assert.equal((await state()).draws.length, 6); await act('close'); ok('القرعة دون تكرار ومجموعة مخصصة');

  // مباراة جديدة، جلسة، حذف واستعادة
  await act('new-match');
  s = await state();
  assert.equal(s.session.matches.length, 1); assert.equal(s.match.status, 'idle');
  await act('start'); await jump(5000); await act('goal', '[data-team="1"]');
  await act('end-session'); await act('confirm-yes');
  s = await state();
  assert.equal(s.history.length, 1); assert.equal(s.history[0].matches.length, 2);
  await shot('7-session');
  await act('del-match', ' >> nth=0'); await act('confirm-yes');
  assert.equal((await state()).history[0].matches.length, 1);
  await act('restore');
  assert.equal((await state()).history[0].matches.length, 2); ok('الجلسة تُحفظ، والحذف بتأكيد وقابل للتراجع');
  const report = await page.evaluate(() => K.sessionText(K.state.history[0]));
  require('fs').writeFileSync(path.join(shots || '/tmp', 'session.txt'), report);
  await page.evaluate(() => K.closeAll());

  // الإعدادات والمظهر الفاتح
  await act('settings'); await page.selectOption('[name="theme"]', { value: 'light' }, { force: true }).catch(async () => {
    await page.click('text=عرض الشاشة'); await page.selectOption('[name="theme"]', 'light'); });
  assert.equal((await state()).settings.theme, 'light');
  await shot('8-settings');
  await act('close'); await shot('9-light');
  await page.evaluate(() => { K.state.settings.theme = 'dark'; K.changed(); });

  // مقاسات مختلفة دون تمرير أفقي
  for (const [w, h] of [[320, 640], [390, 800], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await run(300);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'overflow ' + w);
  }
  ok('لا تمرير أفقي 320 / 390 / 1280');
  await page.evaluate(() => { const s = K.state; s.match.teams = ['الفريق الأبيض', 'الفريق الأسود']; });
  await act('start'); await jump(437000); await act('goal', '[data-team="0"]'); await act('stoppage', '.big'); await jump(52000);
  await page.evaluate(() => K.hideScorer());
  await shot('10-desktop');
  await page.setViewportSize({ width: 390, height: 800 }); await run(300); await shot('11-phone');

  assert.deepEqual(errors, []);
  console.log('كل الاختبارات نجحت');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
