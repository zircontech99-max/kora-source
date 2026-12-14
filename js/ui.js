/* رسم الشاشة الرئيسية */
(function () {
  const K = window.K;
  const T = K.time;
  const $ = (id) => document.getElementById(id);
  K.$ = $;

  /* لا تلمس العنصر إلا إذا تغيّر محتواه (يحافظ على الضغط والتركيز) */
  K.html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  K.text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const btn = (act, label, ic, cls, extra) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '" ' + (extra || '') + '>' + (ic ? K.icon(ic) : '') + label + '</button>';
  K.btn = btn;

  function board(m) {
    const score = T.score(m);
    K.html($('board'), [0, 1].map((i) => {
      const scorers = m.goals.filter((g) => g.team === i && g.scorer).map((g) => K.esc(g.scorer)).join('، ');
      return '<div class="team" style="--c:var(--' + (i ? 'b' : 'a') + ')">' +
        '<button class="name" data-act="teams" title="تعديل الأسماء">' + K.esc(m.teams[i]) + '</button>' +
        '<button class="score" data-act="score" aria-label="تعديل النتيجة">' + score[i] + '</button>' +
        '<div class="scorers">' + scorers + '</div>' +
        '<button class="goal" data-act="goal" data-team="' + i + '">' + K.icon('ball') + 'هدف</button></div>';
    }).join(''));
  }

  function dock(m) {
    const stopped = !!T.openStoppage(m);
    let main = '';
    let minor = '';
    const undo = btn('undo', 'تراجع', 'undo', '', K.state.undo.length ? '' : 'disabled');
    if (m.status === 'idle') {
      main = btn('start', 'بدء المباراة', 'play', 'primary big');
      minor = btn('duration', 'المدة', 'timer') + btn('teams', 'الفريقان', 'edit') + undo + btn('end-session', 'إنهاء الجلسة', 'flag', '', K.state.session.matches.length ? '' : 'disabled');
    } else if (m.status === 'finished') {
      main = btn('new-match', 'مباراة جديدة', 'new', 'primary big') + btn('pens', 'ركلات الجزاء', 'target');
      minor = btn('score', 'تعديل النتيجة', 'edit') + btn('copy-report', 'نسخ التقرير', 'copy') + undo + btn('end-session', 'إنهاء الجلسة', 'flag', 'danger');
    } else {
      const paused = m.status === 'paused';
      main = paused
        ? btn('pause', 'استئناف المباراة', 'play', 'primary big')
        : btn('stoppage', stopped ? 'استئناف اللعب' : 'إيقاف اللعب', stopped ? 'play' : 'hand', (stopped ? 'primary' : 'warn') + ' big') + btn('pause', 'إيقاف مؤقت', 'pause');
      minor = btn('add-time', 'إضافة وقت', 'plus') + btn('injury', 'بدل الضائع', 'timer') + undo + btn('end', 'إنهاء', 'flag', 'danger');
    }
    K.html($('dock'), '<div class="dock-in"><div class="main">' + main + '</div><div class="minor">' + minor + '</div></div>');
  }

  function suggestion(m, now) {
    const s = K.state.settings;
    const lost = T.lost(m, now);
    const el = T.elapsed(m, now);
    const from = T.regularMs(m) - (s.suggestAt === 'before' ? 60000 : 0);
    const show = s.suggestAt !== 'off' && (m.status === 'running' || m.status === 'paused') && m.injurySec === 0 && lost >= 1000 && el >= from && K.dismissed !== m.id + ':' + T.regularMs(m);
    if (!show) return K.html($('suggest'), '');
    const [a, b] = T.suggestions(lost);
    K.html($('suggest'), '<div class="suggest"><h3>اقتراح الوقت بدل الضائع · المهدر ' + K.ltr(K.fmt(lost)) + '</h3><div class="row">' +
      btn('set-injury', K.minutes(a), '', 'warn', 'data-min="' + a + '"') + btn('set-injury', K.minutes(b), '', 'warn', 'data-min="' + b + '"') +
      btn('injury', 'يدوي', 'edit') + '<button class="iconbtn" data-act="dismiss-suggest" aria-label="إخفاء">' + K.icon('x') + '</button></div></div>');
  }

  function timers(now) {
    const list = K.state.timers;
    K.html($('timers'), list.map((t) => {
      const b = (what, ic, label) => '<button class="iconbtn" data-act="timer" data-id="' + t.id + '" data-what="' + what + '" aria-label="' + label + '">' + K.icon(ic) + '</button>';
      return '<div class="tm ' + t.status + '"><header><span>' + K.esc(t.name) + '</span><span>' + (t.status === 'done' ? 'انتهى' : t.status === 'paused' ? 'متوقف' : t.followPlay ? 'مع اللعب' : '') + '</span></header>' +
        '<b dir="ltr" data-timer="' + t.id + '"></b><footer>' +
        (t.status === 'done' ? '' : b('toggle', t.status === 'running' ? 'pause' : 'play', t.status === 'running' ? 'إيقاف' : 'استئناف')) +
        b('restart', 'reset', 'إعادة') + b('remove', 'x', 'حذف') + '</footer></div>';
    }).join(''));
    for (const t of list) {
      const el = document.querySelector('[data-timer="' + t.id + '"]');
      if (el) K.text(el, K.fmt(T.timerRemaining(t, now), true));
    }
  }

  function clock(m, now) {
    const s = K.state.settings;
    const el = T.elapsed(m, now);
    const reg = T.regularMs(m);
    const total = T.totalMs(m);
    const lost = T.lost(m, now);
    const open = T.openStoppage(m);
    const inExtra = m.startedAt && el >= reg;

    let phase = 'جاهزة للبدء';
    let state = '';
    if (m.status === 'finished') phase = 'انتهت المباراة';
    else if (m.status === 'paused') { phase = 'المباراة متوقفة'; state = 'stopped'; }
    else if (m.status === 'running') {
      if (el >= total) { phase = 'انتهى الوقت'; state = 'over'; }
      else { phase = inExtra ? 'الوقت بدل الضائع' : 'الوقت الأساسي'; state = 'running'; }
      if (open) { phase = 'اللعب متوقف'; state = 'stopped'; }
    }
    K.text($('phase'), phase);
    $('phase').dataset.s = state;
    K.html($('durationChip'), K.icon('timer') + K.ltr(K.fmt(m.baseSec * 1000)) + (m.extraSec ? K.ltr((m.extraSec > 0 ? '+' : '-') + K.fmt(Math.abs(m.extraSec) * 1000)) : '') + (m.injurySec ? ' · بدل ضائع ' + K.ltr(K.fmt(m.injurySec * 1000)) : ''));

    const countdown = s.clockMode === 'remaining';
    let main;
    let plus = '';
    if (countdown) {
      main = el <= total ? K.fmt(total - el, true) : '00:00';
      if (el > total) plus = '+' + K.fmt(el - total);
    } else if (inExtra) {
      main = K.fmt(reg);
      plus = '+' + K.fmt(el - reg);
    } else main = K.fmt(el);
    K.text($('clockMain'), main);
    K.text($('clockPlus'), plus);
    /* الأرقام الطويلة مع الوقت الإضافي تحتاج خطًا أصغر */
    $('clockMain').parentNode.style.fontSize = plus ? 'clamp(68px, 22vw, 124px)' : '';

    const other = countdown ? ['المنقضي', K.fmt(el)] : ['المتبقي', K.fmt(Math.max(0, total - el), true)];
    K.html($('clockSub'), '<span>' + other[0] + ' <b>' + K.ltr(other[1]) + '</b></span>' +
      (el > total && m.startedAt ? '<span>تجاوز النهاية <b>' + K.ltr(K.fmt(el - total)) + '</b></span>' : '') +
      (m.startedAt ? '<span>بدأت <b>' + K.clockTime(m.startedAt) + '</b></span>' : '') +
      (m.endedAt ? '<span>انتهت <b>' + K.clockTime(m.endedAt) + '</b></span>' : ''));

    /* الشريط الزمني: المنقضي، فترات التوقف، الأهداف، نهاية الوقت الأساسي */
    const span = Math.max(total, el, 1);
    const pct = (v) => (Math.min(100, (v / span) * 100)).toFixed(2) + '%';
    let tl = '<i class="fill" style="width:' + pct(el) + '"></i>';
    for (const st of m.stoppages) tl += '<i class="stop" style="right:' + pct(st.matchMs) + ';width:' + pct(T.stoppageMs(st, now)) + '"></i>';
    for (const g of m.goals) tl += '<i class="goalmark" style="right:' + pct(g.matchMs) + '"></i>';
    if (span > reg) tl += '<i class="reg" style="right:' + pct(reg) + '"></i>';
    K.html($('timeline'), tl);

    K.text($('lostNow'), K.fmt(open ? T.stoppageMs(open, now) : 0));
    K.text($('lostTotal'), K.fmt(lost));
    K.text($('lostCount'), String(m.stoppages.length));
    $('lostBox').classList.toggle('open', !!open);
  }

  function extras(m, now) {
    const s = K.state;
    K.html($('quick'), s.settings.quick.map((id) => s.templates.find((t) => t.id === id)).filter(Boolean)
      .map((t) => '<button class="chip" data-act="run-tpl" data-id="' + t.id + '">' + K.icon(t.kind === 'timer' ? 'timer' : 'bell') + K.esc(t.name) + '</button>').join(''));
    const next = T.nextAlert(s.alerts, m, now);
    let h = '';
    if (s.alerts.length) {
      h = '<button class="next" data-act="alerts">' + K.icon('bell') + (next && m.status !== 'finished'
        ? '<span>التنبيه القادم: ' + K.esc(next.alert.name) + '</span><b dir="ltr">' + K.fmt(next.in, true) + '</b>'
        : '<span>التنبيهات المُفعّلة: ' + s.alerts.length + '</span>') + '</button>';
    }
    K.html($('nextAlert'), h);
    timers(now);
  }

  function report(m, now) {
    const open = K.state.ui.reportOpen;
    const el = $('report');
    el.classList.toggle('open', open);
    if (!el.firstChild) {
      el.innerHTML = '<button class="report-head" data-act="toggle-report"><h2>' + K.icon('file') + ' تقرير المباراة</h2><span>' + K.icon('down') + '</span></button>' +
        '<button class="summary" data-act="toggle-report" id="repSummary"></button><div class="report-body" id="repBody"></div>';
    }
    el.firstChild.setAttribute('aria-expanded', open);
    K.html($('repSummary'), K.summaryHTML(m, now));
    const body = $('repBody');
    body.hidden = !open;
    if (open) K.html(body, K.detailsHTML(m, Math.floor(now / 1000) * 1000) + '<div class="row">' + btn('copy-report', 'نسخ التقرير', 'copy', 'sm') + btn('save-report', 'تصدير كنص', 'save', 'sm') + '</div>');
  }

  function previous() {
    const ses = K.state.session;
    let h = '';
    if (ses.matches.length) {
      h = '<div class="sec"><h2>' + K.icon('stack') + ' مباريات الجلسة السابقة</h2>' + btn('end-session', 'إنهاء الجلسة', 'flag', 'sm danger') + '</div>';
      for (let i = ses.matches.length - 1; i >= 0; i--) {
        const m = ses.matches[i];
        h += '<div class="item"><button class="grow" data-act="view-match" data-sid="' + ses.id + '" data-mid="' + m.id + '"><b>' + K.esc(K.scoreLine(m)) + '</b><small>المباراة ' + (i + 1) + ' · ' + K.clockTime(m.startedAt) + (m.pens.kicks.length ? ' · جزاء ' + K.esc(K.penLine(m)) : '') + '</small></button>' +
          '<button class="iconbtn" data-act="del-match" data-sid="' + ses.id + '" data-mid="' + m.id + '" aria-label="حذف المباراة">' + K.icon('trash') + '</button></div>';
      }
    }
    K.html($('previous'), h);
  }

  function header(m, now) {
    const ses = K.state.session;
    K.text($('sessionChip'), 'المباراة ' + (ses.matches.length + 1) + ' · ' + new Date(ses.matches.length ? K.sessionDate(ses) : now).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }));
  }

  K.render = () => {
    const m = K.state.match;
    const now = Date.now();
    document.documentElement.dataset.skin = K.state.settings.theme;
    header(m, now);
    board(m);
    clock(m, now);
    suggestion(m, now);
    extras(m, now);
    report(m, now);
    previous();
    dock(m);
    K.renderLive();
  };

  /* ما يتغير مع الزمن فقط */
  K.renderTime = () => {
    const m = K.state.match;
    const now = Date.now();
    clock(m, now);
    suggestion(m, now);
    extras(m, now);
    report(m, now);
    K.renderLive();
  };

  K.changed = () => {
    K.save();
    K.render();
    K.wakeLock();
    if (!K.storageOk && !K.warned) { K.warned = true; K.notify('تعذّر الحفظ على هذا الجهاز. صدّر نسخة احتياطية من الإعدادات.', 'none', true, 'info'); }
  };

  K.toast = (text, undo) => {
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = text;
    if (undo) {
      const b = document.createElement('button');
      b.textContent = 'تراجع';
      b.dataset.act = undo === true ? 'undo' : undo;
      b.onclick = () => setTimeout(() => d.remove());
      d.appendChild(b);
    }
    $('toasts').replaceChildren(d);
    setTimeout(() => d.remove(), 3500);
  };

  K.clearNotices = () => $('notices').replaceChildren();

  /* لافتة تنبيه مع صوت واهتزاز */
  K.notify = (text, sound, sticky, kind) => {
    const s = K.state.settings;
    K.play(sound === 'default' || !sound ? s.sounds.event : sound);
    if (sound !== 'none') K.buzz([250, 120, 250]);
    const box = $('notices');
    const d = document.createElement('div');
    d.className = 'notice ' + (kind || '');
    d.setAttribute('role', 'alert');
    d.innerHTML = K.icon('bell') + '<span></span><button>تم</button>';
    d.querySelector('span').textContent = text;
    d.querySelector('button').onclick = () => d.remove();
    box.appendChild(d);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => d.remove(), sticky ? 20000 : 7000);
  };
})();
