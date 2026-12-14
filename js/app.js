/* التشغيل وربط الأحداث */
(function () {
  const K = window.K;

  Object.assign(K.acts, {
    start: () => K.startMatch(),
    pause: () => K.togglePause(),
    stoppage: () => K.toggleStoppage(),
    goal: (el) => K.addGoal(Number(el.dataset.team)),
    undo: () => { K.hideScorer(); K.undo(); K.refreshModal(); },
    close: () => K.closeModal(),
    duration: () => K.openModal('duration'),
    teams: () => K.openModal('teams'),
    score: () => K.openModal('score'),
    'add-time': () => K.openModal('addTime'),
    injury: () => K.openModal('injury'),
    stoppages: () => K.openModal('stoppages'),
    'dismiss-suggest': () => { K.dismissed = K.state.match.id + ':' + K.time.regularMs(K.state.match); K.render(); },
    'toggle-report': () => { K.state.ui.reportOpen = !K.state.ui.reportOpen; K.save(); K.render(); },
    end: () => K.confirm({ title: 'إنهاء المباراة', text: 'النتيجة ' + K.scoreLine(K.state.match) + '. إنهاء المباراة الآن؟', ok: 'إنهاء المباراة', danger: true }, () => K.endMatch()),
    'new-match': () => { K.hideScorer(); K.newMatchNow(); K.toast('حُفظت المباراة السابقة'); window.scrollTo({ top: 0 }); },
    'end-session': () => {
      const s = K.state;
      const n = s.session.matches.length + (s.match.startedAt || s.match.pens.kicks.length ? 1 : 0);
      if (!n) return K.toast('لا توجد مباريات في هذه الجلسة بعد');
      const live = s.match.status === 'running' || s.match.status === 'paused';
      K.confirm({ title: 'إنهاء الجلسة', text: (live ? 'ستنتهي المباراة الجارية أولًا. ' : '') + 'ستُحفظ الجلسة (' + n + ' مباراة) في السجل وتبدأ جلسة جديدة.', ok: 'إنهاء الجلسة', danger: true }, () => {
        const sid = s.session.id;
        K.closeAll();
        K.hideScorer();
        if (K.endSession()) K.openModal('session', { sid });
      });
    },
  });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = K.acts[el.dataset.act];
    if (fn) fn(el);
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const fn = K.forms[form.dataset.form];
    if (fn) fn(Object.fromEntries(new FormData(form)), form);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.quick) K.toggleQuick(el.dataset.quick, el.checked);
    else if (el.hasAttribute('data-setting')) K.applySetting(el);
    else if (el.hasAttribute('data-autosubmit')) el.form.requestSubmit();
    else if (el.hasAttribute('data-pen-count')) K.setPenCount(Math.round(Number(el.value)));
    else if (el.hasAttribute('data-draw-repeat')) {
      const g = K.state.draws.find((x) => x.id === K.state.ui.drawId) || K.state.draws[0];
      g.noRepeat = el.checked; g.used = []; K.save(); K.refreshModal();
    } else if (el.hasAttribute('data-import') && el.files[0]) el.files[0].text().then(K.importData);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (K.topModal()) K.closeModal(); else K.hideScorer(); } });
  document.addEventListener('pointerdown', () => K.unlockAudio(), { passive: true });

  const beat = () => { K.tick(); K.renderTime(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { beat(); K.wakeLock(); } });
  window.addEventListener('pageshow', () => beat());
  /* نافذة أخرى غيّرت البيانات: اعتمد الأحدث ولا تكتب فوقه */
  window.addEventListener('storage', (e) => { if (e.key === K.STORAGE_KEY && e.newValue) { K.state = K.load(); K.render(); K.refreshModal(); } });

  document.querySelectorAll('[data-ic]').forEach((el) => { el.innerHTML = K.icon(el.dataset.ic); });
  K.state = K.load();
  K.render();
  beat();
  setInterval(beat, 200);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

  const ses = K.state.session;
  if (ses.matches.length && new Date(K.sessionDate(ses)).toDateString() !== new Date().toDateString()) {
    K.notify('جلسة ' + K.dateLabel(K.sessionDate(ses)) + ' ما زالت مفتوحة. أنهِها من «الجلسات» قبل مباريات اليوم.', 'none', true, 'info');
  }
})();
