/* إطار النوافذ المنبثقة + نوافذ المباراة. المؤقت يستمر خلفها وأزرار التحكم تبقى أعلاها */
(function () {
  const K = window.K;
  const T = K.time;
  const stack = [];
  K.modals = {};
  K.acts = {};
  K.forms = {};

  K.field = (label, control) => '<label class="field">' + label + control + '</label>';
  K.input = (name, value, attrs) => '<input name="' + name + '" value="' + K.esc(value) + '" ' + (attrs || 'type="text"') + '>';
  K.select = (name, options, value, attrs) => '<select name="' + name + '" ' + (attrs || '') + '>' +
    Object.entries(options).map(([v, l]) => '<option value="' + v + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + K.esc(l) + '</option>').join('') + '</select>';
  K.check = (name, checked, label, attrs) => '<label class="check"><input type="checkbox" name="' + name + '"' + (checked ? ' checked' : '') + ' ' + (attrs || '') + '><span>' + label + '</span></label>';
  K.timeFields = (totalSec) => '<div class="two">' + K.field('دقائق', K.input('min', Math.floor(totalSec / 60), 'type="number" min="0" max="999" inputmode="numeric"')) +
    K.field('ثوانٍ', K.input('sec', totalSec % 60, 'type="number" min="0" max="59" inputmode="numeric"')) + '</div>';

  const paint = (entry) => {
    const def = K.modals[entry.name];
    const body = entry.el.querySelector('.body');
    const top = body.scrollTop;
    entry.el.querySelector('h2').textContent = typeof def.title === 'function' ? def.title(entry.params) : def.title;
    body.innerHTML = def.body(entry.params);
    body.scrollTop = top;
  };

  K.openModal = (name, params) => {
    const el = document.createElement('div');
    el.className = 'overlay';
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" tabindex="-1">' +
      (name === 'confirm' ? '' : '<div class="live"></div>') +
      '<header><h2></h2><button class="iconbtn" data-act="close" aria-label="إغلاق">' + K.icon('x') + '</button></header><div class="body"></div></div>';
    const entry = { name, params: params || {}, el, focus: document.activeElement };
    stack.push(entry);
    K.$('modalRoot').appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) K.closeModal(); });
    paint(entry);
    el.querySelector('.sheet').focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    K.renderLive();
  };

  K.closeModal = () => {
    const entry = stack.pop();
    if (!entry) return;
    entry.el.remove();
    if (entry.focus && entry.focus.isConnected) entry.focus.focus({ preventScroll: true });
    if (!stack.length) document.body.style.overflow = '';
    else paint(stack[stack.length - 1]);
  };
  K.closeAll = () => { while (stack.length) K.closeModal(); };
  K.topModal = () => stack[stack.length - 1] || null;
  K.refreshModal = () => { const e = K.topModal(); if (e) paint(e); };

  /* الشريط الحي أعلى كل نافذة */
  K.renderLive = () => {
    const e = K.topModal();
    const el = e && e.el.querySelector('.live');
    if (!el) return;
    const m = K.state.match;
    const now = Date.now();
    const score = T.score(m);
    const open = T.openStoppage(m);
    let h = '<b dir="ltr" data-live="time"></b><span dir="ltr">' + score[0] + ' - ' + score[1] + '</span>';
    if (m.status === 'running') h += '<span data-live="lost" style="color:var(--warn)"></span><button class="btn sm ' + (open ? 'primary' : 'warn') + '" data-act="stoppage">' + (open ? 'استئناف اللعب' : 'إيقاف اللعب') + '</button>';
    else h += '<small>' + (m.status === 'paused' ? 'المباراة متوقفة' : m.status === 'finished' ? 'انتهت' : 'لم تبدأ') + '</small>';
    K.html(el, h);
    el._h = h;
    el.querySelector('[data-live="time"]').textContent = K.fmt(T.elapsed(m, now));
    const lost = el.querySelector('[data-live="lost"]');
    if (lost) lost.textContent = open ? K.fmt(T.stoppageMs(open, now)) : '';
  };

  K.confirm = (opts, onYes) => K.openModal('confirm', Object.assign({ onYes }, opts));
  K.modals.confirm = {
    title: (p) => p.title,
    body: (p) => '<p style="margin:0">' + K.esc(p.text) + '</p><div class="row end">' + K.btn('close', 'إلغاء') + K.btn('confirm-yes', p.ok || 'تأكيد', 'check', p.danger ? 'danger solid' : 'primary') + '</div>',
  };
  K.acts['confirm-yes'] = () => { const fn = K.topModal().params.onYes; K.closeModal(); fn(); };

  /* مدة المباراة */
  K.modals.duration = {
    title: 'مدة المباراة',
    body: () => {
      const m = K.state.match;
      return '<div class="chips">' + [7, 10, 15, 20, 25, 30, 45].map((n) => '<button class="chip' + (m.baseSec === n * 60 ? ' on' : '') + '" data-act="pick-duration" data-min="' + n + '">' + K.minutes(n) + '</button>').join('') + '</div>' +
        '<form data-form="duration">' + K.timeFields(m.baseSec) + '<button class="btn primary block" style="margin-top:12px">حفظ المدة</button></form>';
    },
  };
  K.acts['pick-duration'] = (el) => { K.setBase(Number(el.dataset.min) * 60); K.closeModal(); };
  K.forms.duration = (d) => {
    const sec = K.parseTime(d.min, d.sec);
    if (!sec) return K.toast('أدخل مدة أكبر من صفر');
    K.setBase(sec);
    K.closeModal();
  };

  K.modals.teams = {
    title: 'أسماء الفريقين',
    body: () => {
      const m = K.state.match;
      return '<form data-form="teams" style="display:flex;flex-direction:column;gap:12px">' +
        K.field('الفريق الأول', K.input('t0', m.teams[0], 'type="text" maxlength="24" required')) +
        K.field('الفريق الثاني', K.input('t1', m.teams[1], 'type="text" maxlength="24" required')) +
        K.check('def', false, 'اجعلها الأسماء الافتراضية') + '<button class="btn primary">حفظ الأسماء</button></form>';
    },
  };
  K.forms.teams = (d) => {
    const names = [d.t0.trim() || 'الفريق الأول', d.t1.trim() || 'الفريق الثاني'];
    K.commit('تغيير أسماء الفريقين', () => { K.state.match.teams = names; if (d.def) K.state.settings.teams = names.slice(); });
    K.closeModal();
  };

  K.modals.addTime = {
    title: 'إضافة وقت إلى الوقت الأساسي',
    body: () => {
      const m = K.state.match;
      const b = (s, label) => '<button class="btn" data-act="add-sec" data-sec="' + s + '">' + label + '</button>';
      return '<p class="empty">الأساسي ' + K.ltr(K.fmt(m.baseSec * 1000)) + ' · المضاف ' + K.ltr((m.extraSec < 0 ? '-' : '') + K.fmt(Math.abs(m.extraSec) * 1000)) + '</p>' +
        '<div class="trio">' + b(30, '+30 ثانية') + b(60, '+دقيقة') + b(120, '+دقيقتان') + b(-30, '−30 ثانية') + b(-60, '−دقيقة') + b(300, '+5 دقائق') + '</div>' +
        '<form data-form="addTime">' + K.timeFields(0) + '<button class="btn primary block" style="margin-top:12px">إضافة المدة</button></form>';
    },
  };
  K.acts['add-sec'] = (el) => { K.addTime(Number(el.dataset.sec)); K.closeModal(); };
  K.forms.addTime = (d) => { const s = K.parseTime(d.min, d.sec); if (!s) return K.toast('أدخل مدة أكبر من صفر'); K.addTime(s); K.closeModal(); };

  K.modals.injury = {
    title: 'الوقت بدل الضائع',
    body: () => {
      const m = K.state.match;
      const lost = T.lost(m, Date.now());
      const [a, b] = T.suggestions(lost);
      return '<p style="margin:0">إجمالي الوقت المهدر: <b>' + K.ltr(K.fmt(lost)) + '</b>' + (m.injurySec ? ' · المحتسب الآن: <b>' + K.ltr(K.fmt(m.injurySec * 1000)) + '</b>' : '') + '</p>' +
        '<div class="two">' + [a, b].map((n, i) => '<button class="btn warn" data-act="set-injury" data-min="' + n + '">الاقتراح ' + (i ? 'الثاني' : 'الأول') + ': ' + K.minutes(n) + '</button>').join('') + '</div>' +
        '<h3>أو أدخل الوقت يدويًا</h3><form data-form="injury">' + K.timeFields(m.injurySec) + '<button class="btn primary block" style="margin-top:12px">احتساب الوقت</button></form>' +
        (m.injurySec ? K.btn('set-injury', 'إلغاء بدل الضائع', 'x', 'danger', 'data-min="0"') : '');
    },
  };
  K.acts['set-injury'] = (el) => { K.setInjury(Number(el.dataset.min) * 60); if (K.topModal()) K.closeModal(); };
  K.forms.injury = (d) => { K.setInjury(K.parseTime(d.min, d.sec)); K.closeModal(); };

  K.modals.stoppages = {
    title: 'فترات توقف اللعب',
    body: () => {
      const m = K.state.match;
      const now = Date.now();
      if (!m.stoppages.length) return '<p class="empty">لا توجد توقفات بعد. اضغط «إيقاف اللعب» عند خروج الكرة أو الإصابة.</p>';
      return '<p style="margin:0">' + m.stoppages.length + ' توقف · الإجمالي <b>' + K.ltr(K.fmt(T.lost(m, now))) + '</b></p><div>' +
        m.stoppages.map((s, i) => '<div class="item"><span class="grow">توقف ' + (i + 1) + ' عند ' + K.ltr(T.stamp(m, s.matchMs)) + ' · المدة <b>' + K.ltr(K.fmt(T.stoppageMs(s, now))) + '</b>' + (s.end == null ? ' (مستمر)' : '') + '<small>' + K.clockTime(s.start) + '</small></span>' +
          (s.end != null ? '<button class="iconbtn" data-act="del-stop" data-id="' + s.id + '" aria-label="حذف هذا التوقف">' + K.icon('trash') + '</button>' : '') + '</div>').join('') + '</div>';
    },
  };
  K.acts['del-stop'] = (el) => {
    K.commit('حذف فترة توقف', () => { const m = K.state.match; m.stoppages = m.stoppages.filter((s) => s.id !== el.dataset.id); });
    K.refreshModal();
    K.toast('حُذف التوقف', true);
  };

  /* تعديل النتيجة والأهداف */
  K.modals.score = {
    title: 'تعديل النتيجة',
    body: () => {
      const m = K.state.match;
      let h = m.goals.length ? '' : '<p class="empty">لا توجد أهداف مسجلة.</p>';
      h += '<div>' + m.goals.map((g) => '<form class="item" data-form="goalEdit" data-id="' + g.id + '"><span dir="ltr" class="num">' + K.ltr(T.stamp(m, g.matchMs)) + '</span>' +
        K.select('team', { 0: m.teams[0], 1: m.teams[1] }, g.team, 'data-autosubmit') +
        '<input type="text" name="scorer" value="' + K.esc(g.scorer) + '" placeholder="اسم المسجل" data-autosubmit maxlength="30">' +
        '<button type="button" class="iconbtn" data-act="del-goal" data-id="' + g.id + '" aria-label="حذف الهدف">' + K.icon('trash') + '</button></form>').join('') + '</div>';
      if (m.status !== 'idle') h += '<div class="two">' + [0, 1].map((i) => K.btn('add-goal-edit', 'هدف ' + K.esc(m.teams[i]), 'plus', '', 'data-team="' + i + '"')).join('') + '</div>';
      return h;
    },
  };
  K.forms.goalEdit = (d, form) => {
    const g = K.state.match.goals.find((x) => x.id === form.dataset.id);
    if (!g || (g.team === Number(d.team) && g.scorer === d.scorer.trim())) return;
    K.commit('تعديل هدف', () => { const x = K.state.match.goals.find((v) => v.id === form.dataset.id); x.team = Number(d.team); x.scorer = d.scorer.trim(); });
    K.toast('حُفظ التعديل', true);
  };
  K.acts['del-goal'] = (el) => {
    K.commit('حذف هدف', () => { const m = K.state.match; m.goals = m.goals.filter((g) => g.id !== el.dataset.id); });
    K.refreshModal();
    K.toast('حُذف الهدف', true);
  };
  K.acts['add-goal-edit'] = (el) => {
    const team = Number(el.dataset.team);
    K.commit('إضافة هدف', () => {
      const m = K.state.match;
      const now = Date.now();
      m.goals.push({ id: K.uid(), team, t: m.endedAt ?? now, matchMs: T.elapsed(m, now), scorer: '' });
    });
    K.refreshModal();
  };

  /* اسم المسجل: شريط اختياري لا يعطّل المباراة */
  let scorerTimer = null;
  K.hideScorer = () => { clearTimeout(scorerTimer); const bar = K.$('scorerBar'); bar.hidden = true; bar.innerHTML = ''; };
  K.goalPrompt = (id) => {
    if (!K.state.settings.askScorer) return K.toast('سُجّل الهدف', true);
    const bar = K.$('scorerBar');
    const all = K.state.session.matches.concat(K.state.match).flatMap((m) => m.goals.map((g) => g.scorer)).filter(Boolean);
    const names = [...new Set(all.reverse())].slice(0, 6);
    bar.innerHTML = '<div class="row"><b class="grow">سُجّل الهدف. من سجّله؟ (اختياري)</b>' + K.btn('undo', 'تراجع', 'undo', 'sm') +
      '<button class="iconbtn" data-act="close-scorer" aria-label="إغلاق">' + K.icon('x') + '</button></div>' +
      (names.length ? '<div class="chips">' + names.map((n) => '<button class="chip" data-act="pick-scorer" data-name="' + K.esc(n) + '">' + K.esc(n) + '</button>').join('') + '</div>' : '') +
      '<form data-form="scorer" class="row"><input class="grow" style="width:auto" type="text" name="scorer" placeholder="اسم المسجل" maxlength="30" autocomplete="off"><button class="btn primary">حفظ</button></form>';
    bar.hidden = false;
    bar.dataset.goal = id;
    clearTimeout(scorerTimer);
    scorerTimer = setTimeout(function hide() {
      const input = bar.querySelector('input');
      if (input && (document.activeElement === input || input.value)) scorerTimer = setTimeout(hide, 5000);
      else K.hideScorer();
    }, 9000);
  };
  const setScorer = (name) => {
    const id = K.$('scorerBar').dataset.goal;
    if (name) K.commit('اسم المسجل', () => { const g = K.state.match.goals.find((x) => x.id === id); if (!g) return false; g.scorer = name; });
    K.hideScorer();
  };
  K.forms.scorer = (d) => setScorer(d.scorer.trim());
  K.acts['pick-scorer'] = (el) => setScorer(el.dataset.name);
  K.acts['close-scorer'] = () => K.hideScorer();
})();
