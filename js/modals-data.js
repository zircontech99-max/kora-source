/* سجل الجلسات، تقارير المباريات السابقة، الإعدادات، التصدير والنسخ الاحتياطي */
(function () {
  const K = window.K;

  /* ───── النسخ والتصدير ───── */
  K.downloads = null;
  const inArtifact = !!(window.claude && window.claude.use);
  if (inArtifact) window.claude.use('downloads').then((d) => { K.downloads = d; }).catch(() => {});

  K.modals.text = {
    title: 'انسخ النص',
    body: (p) => '<p class="empty">ظلّل النص ثم انسخه.</p><textarea readonly style="min-height:260px">' + K.esc(p.text) + '</textarea>',
  };
  const showText = (text) => { K.openModal('text', { text }); const t = K.topModal().el.querySelector('textarea'); t.focus(); t.select(); };

  K.copyText = (text) => {
    const done = () => K.toast('تم النسخ');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => showText(text));
    else showText(text);
  };

  K.saveFile = async (filename, text) => {
    try {
      if (K.downloads) { await K.downloads.save({ filename, data: text }); return K.toast('تم حفظ الملف'); }
      if (inArtifact) return showText(text);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      if (!e || e.code !== 'declined') showText(text);
    }
  };

  const fileDate = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + K.pad(d.getMonth() + 1) + '-' + K.pad(d.getDate()); };
  const allSessions = () => (K.state.session.matches.length ? [K.state.session] : []).concat(K.state.history);
  const findSession = (sid) => allSessions().find((s) => s.id === sid);
  const findMatch = (sid, mid) => { const s = findSession(sid); return s && s.matches.find((m) => m.id === mid); };

  K.acts['copy-report'] = () => K.copyText(K.reportText(K.state.match));
  K.acts['save-report'] = () => K.saveFile('report-' + fileDate(Date.now()) + '.txt', K.reportText(K.state.match));

  /* ───── الجلسات ───── */
  K.modals.sessions = {
    title: 'سجل الجلسات',
    body: () => {
      const list = allSessions();
      const cur = K.state.session.matches.length || K.state.match.startedAt;
      return (cur ? K.btn('end-session', 'إنهاء الجلسة الحالية', 'flag', 'danger') : '') +
        (list.length ? '<div>' + list.map((s) => '<div class="item"><button class="grow" data-act="view-session" data-sid="' + s.id + '"><b>' + K.dateLabel(K.sessionDate(s)) + (s === K.state.session ? ' (الحالية)' : '') + '</b><small>' + s.matches.length + ' مباراة · ' +
          s.matches.map((m) => K.ltr(K.time.score(m).join(' - '))).join('، ') + '</small></button>' +
          '<button class="iconbtn" data-act="del-session" data-sid="' + s.id + '" aria-label="حذف الجلسة">' + K.icon('trash') + '</button></div>').join('') + '</div>'
          : '<p class="empty">لا توجد جلسات محفوظة بعد. تُحفظ المباراة عند بدء مباراة جديدة أو إنهاء الجلسة.</p>');
    },
  };
  K.modals.session = {
    title: (p) => { const s = findSession(p.sid); return s ? 'جلسة ' + K.dateLabel(K.sessionDate(s)) : 'الجلسة'; },
    body: (p) => {
      const s = findSession(p.sid);
      if (!s) return '<p class="empty">حُذفت هذه الجلسة.</p>';
      return '<div class="summary" style="padding-inline:0">' + K.sessionSummary(s.matches).map(([a, b]) => '<span>' + K.esc(a) + '</span><span>' + K.esc(b) + '</span>').join('') + '</div><div>' +
        s.matches.map((m, i) => '<div class="item"><button class="grow" data-act="view-match" data-sid="' + s.id + '" data-mid="' + m.id + '"><b>' + K.esc(K.scoreLine(m)) + '</b><small>المباراة ' + (i + 1) + ' · ' + K.clockTime(m.startedAt) + '</small></button>' +
          '<button class="iconbtn" data-act="del-match" data-sid="' + s.id + '" data-mid="' + m.id + '" aria-label="حذف المباراة">' + K.icon('trash') + '</button></div>').join('') + '</div>' +
        '<div class="row">' + K.btn('copy-session', 'نسخ الملخص والتقارير', 'copy', '', 'data-sid="' + s.id + '"') + K.btn('save-session', 'تصدير كنص', 'save', '', 'data-sid="' + s.id + '"') + '</div>';
    },
  };
  K.modals.match = {
    title: (p) => { const m = findMatch(p.sid, p.mid); return m ? K.scoreLine(m) : 'المباراة'; },
    body: (p) => {
      const m = findMatch(p.sid, p.mid);
      if (!m) return '<p class="empty">حُذفت هذه المباراة.</p>';
      const d = 'data-sid="' + p.sid + '" data-mid="' + p.mid + '"';
      return K.detailsHTML(m, m.endedAt || Date.now()) + '<div class="row">' + K.btn('copy-match', 'نسخ', 'copy', '', d) + K.btn('save-match', 'تصدير كنص', 'save', '', d) + K.btn('del-match', 'حذف المباراة', 'trash', 'danger', d) + '</div>';
    },
  };
  K.acts.sessions = () => K.openModal('sessions');
  K.acts['view-session'] = (el) => K.openModal('session', { sid: el.dataset.sid });
  K.acts['view-match'] = (el) => K.openModal('match', { sid: el.dataset.sid, mid: el.dataset.mid });
  K.acts['copy-match'] = (el) => K.copyText(K.reportText(findMatch(el.dataset.sid, el.dataset.mid)));
  K.acts['save-match'] = (el) => { const m = findMatch(el.dataset.sid, el.dataset.mid); K.saveFile('match-' + fileDate(m.startedAt || Date.now()) + '.txt', K.reportText(m)); };
  K.acts['copy-session'] = (el) => K.copyText(K.sessionText(findSession(el.dataset.sid)));
  K.acts['save-session'] = (el) => { const s = findSession(el.dataset.sid); K.saveFile('session-' + fileDate(K.sessionDate(s)) + '.txt', K.sessionText(s)); };

  /* الحذف: تأكيد ثم فرصة أخيرة للتراجع */
  let trash = null;
  const remember = () => { trash = JSON.stringify({ session: K.state.session, history: K.state.history }); };
  K.acts.restore = () => {
    if (!trash) return;
    Object.assign(K.state, JSON.parse(trash));
    trash = null;
    K.changed();
    K.refreshModal();
    K.toast('تمت الاستعادة');
  };
  K.acts['del-match'] = (el) => {
    const { sid, mid } = el.dataset;
    const m = findMatch(sid, mid);
    K.confirm({ title: 'حذف المباراة', text: 'حذف مباراة «' + K.scoreLine(m) + '» وتقريرها؟', ok: 'حذف المباراة', danger: true }, () => {
      remember();
      const s = findSession(sid);
      s.matches = s.matches.filter((x) => x.id !== mid);
      K.state.history = K.state.history.filter((x) => x.matches.length);
      K.changed();
      const top = K.topModal();
      if (top && top.name === 'match') K.closeModal(); else K.refreshModal();
      K.toast('حُذفت المباراة', 'restore');
    });
  };
  K.acts['del-session'] = (el) => {
    const s = findSession(el.dataset.sid);
    K.confirm({ title: 'حذف الجلسة', text: 'حذف جلسة ' + K.dateLabel(K.sessionDate(s)) + ' بكل مبارياتها (' + s.matches.length + ')؟', ok: 'حذف الجلسة', danger: true }, () => {
      remember();
      if (s === K.state.session) K.state.session = K.newSession();
      else K.state.history = K.state.history.filter((x) => x.id !== s.id);
      K.changed();
      K.refreshModal();
      K.toast('حُذفت الجلسة', 'restore');
    });
  };

  /* ───── الإعدادات ───── */
  K.modals.settings = {
    title: 'الإعدادات',
    body: () => {
      const s = K.state.settings;
      const f = (label, html) => K.field(label, html);
      const sound = (key, label) => '<div class="row"><div class="grow">' + f(label, K.select('sounds.' + key, K.SOUNDS, s.sounds[key], 'data-setting')) + '</div><button class="iconbtn" data-act="test-sound" data-key="' + key + '" aria-label="تجربة الصوت" style="align-self:flex-end">' + K.icon('sound') + '</button></div>';
      return K.btn('install', 'تثبيت التطبيق على الهاتف', 'phone', 'primary block') +
        '<details open><summary>المباراة</summary><div>' +
        f('مدة المباراة الافتراضية (دقيقة)', K.input('baseMin', s.baseMin, 'type="number" min="1" max="120" data-setting')) +
        '<div class="two">' + f('الفريق الأول', K.input('teams.0', s.teams[0], 'type="text" maxlength="24" data-setting')) + f('الفريق الثاني', K.input('teams.1', s.teams[1], 'type="text" maxlength="24" data-setting')) + '</div>' +
        f('عدد ركلات الجزاء', K.input('penCount', s.penCount, 'type="number" min="1" max="30" data-setting')) +
        K.check('askScorer', s.askScorer, 'اسأل عن اسم مسجل الهدف', 'data-setting') + '</div></details>' +
        '<details><summary>التنبيهات والأصوات</summary><div>' + K.check('soundOn', s.soundOn, 'تشغيل الأصوات', 'data-setting') + K.check('vibrate', s.vibrate, 'الاهتزاز (الهواتف المدعومة)', 'data-setting') +
        f('مستوى الصوت', '<input type="range" name="volume" min="0.1" max="1" step="0.1" value="' + s.volume + '" data-setting>') +
        sound('event', 'صوت الأحداث') + sound('goal', 'صوت الأهداف') + sound('end', 'صوت انتهاء الوقت والمباراة') + sound('timer', 'صوت انتهاء العداد') + '</div></details>' +
        '<details><summary>الوقت بدل الضائع</summary><div>' + f('إظهار الاقتراح تلقائيًا', K.select('suggestAt', { end: 'عند انتهاء الوقت الأساسي', before: 'قبل انتهائه بدقيقة', off: 'لا، سأفتحه يدويًا' }, s.suggestAt, 'data-setting')) + '</div></details>' +
        '<details><summary>عرض الشاشة</summary><div>' + f('المؤقت الكبير يعرض', K.select('clockMode', { elapsed: 'الوقت المنقضي', remaining: 'الوقت المتبقي' }, s.clockMode, 'data-setting')) +
        f('المظهر', K.select('theme', { dark: 'داكن', light: 'فاتح' }, s.theme, 'data-setting')) + K.check('wake', s.wake, 'إبقاء الشاشة مضاءة أثناء المباراة', 'data-setting') + '</div></details>' +
        '<details><summary>الأزرار السريعة</summary><div><small>اختر القوالب التي تظهر في الشاشة الرئيسية</small>' +
        K.state.templates.map((t) => K.check('quick', s.quick.includes(t.id), K.esc(t.name), 'data-quick="' + t.id + '"')).join('') + '</div></details>' +
        '<details><summary>حفظ البيانات</summary><div><p class="empty">' + (K.storageOk ? 'تُحفظ البيانات تلقائيًا على هذا الجهاز وهذا المتصفح بعد كل عملية. مسح بيانات المتصفح يحذفها، فخذ نسخة احتياطية من حين لآخر.' : 'الحفظ غير متاح في هذا المتصفح الآن. خذ نسخة احتياطية.') + '</p>' +
        K.btn('backup', 'تصدير نسخة احتياطية', 'save') + f('استعادة من نسخة احتياطية', '<input type="file" accept=".json,application/json" data-import>') +
        f('أو الصق محتوى النسخة هنا', '<textarea id="importText" style="min-height:70px" dir="ltr"></textarea>') + K.btn('import-text', 'استعادة من النص', 'reset') +
        K.btn('wipe', 'حذف كل البيانات', 'trash', 'danger') + '</div></details>';
    },
  };
  K.acts.settings = () => K.openModal('settings');
  K.acts['test-sound'] = (el) => K.play(K.state.settings.sounds[el.dataset.key]);

  K.applySetting = (el) => {
    const s = K.state.settings;
    const m = K.state.match;
    const name = el.name;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (name === 'baseMin' || name === 'penCount') {
      v = Number(v);
      const max = name === 'baseMin' ? 120 : 30;
      if (!(v >= 1 && v <= max)) { el.value = s[name]; return K.toast('أدخل رقمًا من 1 إلى ' + max); }
    }
    if (name === 'volume') v = Number(v);
    if (name.startsWith('sounds.')) s.sounds[name.slice(7)] = v;
    else if (name.startsWith('teams.')) {
      const i = Number(name.slice(6));
      s.teams[i] = v.trim() || K.defaultSettings().teams[i];
      if (m.status === 'idle') m.teams[i] = s.teams[i];
    } else s[name] = v;
    if (name === 'baseMin' && m.status === 'idle') m.baseSec = Math.round(v * 60);
    if (name === 'penCount' && !m.pens.kicks.length) m.pens.count = v;
    K.changed();
  };
  K.toggleQuick = (id, on) => {
    const s = K.state.settings;
    s.quick = s.quick.filter((q) => q !== id);
    if (on) s.quick.push(id);
    K.changed();
  };

  K.acts.backup = () => K.saveFile('kora-backup-' + fileDate(Date.now()) + '.json', JSON.stringify(Object.assign({}, K.state, { undo: [] })));
  K.importData = (text) => {
    let data;
    try { data = JSON.parse(text); } catch (e) {}
    if (!K.validState(data)) return K.toast('هذا ليس ملف نسخة احتياطية صالحًا');
    K.confirm({ title: 'استعادة النسخة', text: 'ستحل النسخة محل كل البيانات الحالية (' + data.history.length + ' جلسة محفوظة). متابعة؟', ok: 'استعادة', danger: true }, () => {
      K.state = K.normalizeState(data);
      K.changed();
      K.closeAll();
      K.toast('تمت استعادة البيانات');
    });
  };
  K.acts['import-text'] = () => K.importData(K.$('importText').value);
  K.acts.wipe = () => K.confirm({ title: 'حذف كل البيانات', text: 'سيُحذف كل شيء: الجلسات والمباريات والقوالب والإعدادات. لا يمكن التراجع.', ok: 'حذف الكل', danger: true }, () => {
    K.wipe();
    K.state = K.freshState();
    K.changed();
    K.closeAll();
  });
})();
