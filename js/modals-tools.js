/* التنبيهات، العدادات، القوالب، القرعة، ضربات الجزاء */
(function () {
  const K = window.K;
  const T = K.time;

  const BASIS = { elapsed: 'بعد مرور (من البداية)', remaining: 'قبل النهاية (المتبقي)', start: 'عند بداية المباراة', end: 'عند انتهاء المباراة' };
  const soundOptions = () => Object.assign({ default: 'الصوت الافتراضي' }, K.SOUNDS);

  K.describe = (x, kind) => {
    if (kind === 'timer') return K.fmt(x.durationSec * 1000) + (x.followPlay ? ' · يتوقف مع اللعب' : '');
    if (x.basis === 'start') return 'عند البداية';
    if (x.basis === 'end') return 'عند النهاية';
    const t = K.fmt(x.atSec * 1000);
    return (x.repeat ? 'كل ' + t + (x.basis === 'remaining' ? ' من المتبقي' : '') : x.basis === 'elapsed' ? 'عند ' + t : 'قبل النهاية بـ ' + t) + (x.inStoppage ? '' : ' · يتوقف مع اللعب');
  };

  const alertFields = (a) => K.field('اسم الحدث', K.input('name', a.name || '', 'type="text" maxlength="40" placeholder="مثال: تغيير الحارس"')) +
    K.field('يعتمد على', K.select('basis', BASIS, a.basis || 'elapsed')) + K.timeFields(a.atSec ?? 300) +
    K.check('repeat', a.repeat, 'يتكرر كل هذه المدة') + K.check('inStoppage', a.inStoppage ?? true, 'يستمر حسابه أثناء توقف اللعب') +
    K.field('صوت التنبيه', K.select('sound', soundOptions(), a.sound || 'default'));
  const timerFields = (t) => K.field('اسم المؤقت', K.input('name', t.name || '', 'type="text" maxlength="40" placeholder="مثال: إيقاف لاعب"')) +
    K.timeFields(t.durationSec ?? 60) + K.check('followPlay', t.followPlay, 'يتوقف مع توقف اللعب') +
    K.field('صوت الانتهاء', K.select('sound', soundOptions(), t.sound || 'default'));

  const readAlert = (d) => {
    const atSec = K.parseTime(d.min, d.sec);
    const timed = d.basis === 'elapsed' || d.basis === 'remaining';
    if (timed && d.repeat && !atSec) { K.toast('حدّد مدة التكرار'); return null; }
    const x = { basis: d.basis, atSec: timed ? atSec : 0, repeat: timed && !!d.repeat, inStoppage: !!d.inStoppage, sound: d.sound };
    x.name = d.name.trim() || K.describe(x, 'alert');
    return x;
  };
  const readTimer = (d) => {
    const durationSec = K.parseTime(d.min, d.sec);
    if (!durationSec) { K.toast('أدخل مدة أكبر من صفر'); return null; }
    return { durationSec, followPlay: !!d.followPlay, sound: d.sound, name: d.name.trim() || 'عداد ' + K.fmt(durationSec * 1000) };
  };
  const formWrap = (form, fields, label) => '<form data-form="' + form + '" style="display:flex;flex-direction:column;gap:10px">' + fields + '<button class="btn primary">' + label + '</button></form>';

  K.modals.alertForm = {
    title: (p) => (p.id ? 'تعديل حدث' : 'إضافة حدث'),
    body: (p) => {
      const a = p.id ? K.state.alerts.find((x) => x.id === p.id) || {} : {};
      return formWrap('alert', alertFields(a) + (p.id ? '' : K.check('asTpl', false, 'احفظه أيضًا كقالب')), p.id ? 'حفظ التعديل' : 'إضافة الحدث') +
        (p.id ? '' : K.btn('alerts', 'الأحداث المُفعّلة (' + K.state.alerts.length + ')', 'bell'));
    },
  };
  K.forms.alert = (d) => {
    const data = readAlert(d);
    if (!data) return;
    const id = K.topModal().params.id;
    if (!K.saveAlert(data, id)) return;
    if (d.asTpl) { K.state.templates.push(Object.assign({ id: K.uid(), kind: 'alert' }, data)); K.changed(); }
    K.closeModal();
    K.toast(id ? 'حُفظ الحدث' : 'أُضيف الحدث', true);
  };

  K.modals.alerts = {
    title: 'الأحداث المُفعّلة',
    body: () => {
      const m = K.state.match;
      return (K.state.alerts.length ? '<div>' + K.state.alerts.map((a) => '<div class="item"><span class="grow"><b>' + K.esc(a.name) + '</b><small>' + K.esc(K.describe(a, 'alert')) + (!a.repeat && m.fired[a.id] ? ' · تم ✓' : '') + '</small></span>' +
        '<button class="iconbtn" data-act="alert-edit" data-id="' + a.id + '" aria-label="تعديل">' + K.icon('edit') + '</button><button class="iconbtn" data-act="alert-del" data-id="' + a.id + '" aria-label="حذف">' + K.icon('trash') + '</button></div>').join('') + '</div>'
        : '<p class="empty">لا توجد أحداث مُفعّلة.</p>') + K.btn('alert-new', 'إضافة حدث', 'plus', 'primary');
    },
  };
  K.acts.alerts = () => K.openModal('alerts');
  K.acts['alert-new'] = () => K.openModal('alertForm');
  K.acts['alert-edit'] = (el) => K.openModal('alertForm', { id: el.dataset.id });
  K.acts['alert-del'] = (el) => { K.removeAlert(el.dataset.id); K.refreshModal(); K.toast('حُذف الحدث', true); };

  K.modals.timerForm = {
    title: 'إضافة مؤقت',
    body: () => '<div class="trio">' + [[30, '30 ثانية'], [60, 'دقيقة'], [120, 'دقيقتان']].map(([s, l]) => K.btn('quick-timer', l, 'play', '', 'data-sec="' + s + '"')).join('') + '</div><h3>أو مؤقت مخصص</h3>' +
      formWrap('timer', timerFields({}) + K.check('asTpl', false, 'احفظه أيضًا كقالب'), 'تشغيل المؤقت'),
  };
  K.acts['timer-new'] = () => K.openModal('timerForm');
  K.acts['quick-timer'] = (el) => {
    const s = Number(el.dataset.sec);
    K.startTimer({ name: el.textContent.trim(), durationSec: s, sound: 'default', followPlay: false });
    K.closeModal();
  };
  K.forms.timer = (d) => {
    const data = readTimer(d);
    if (!data) return;
    if (d.asTpl) K.state.templates.push(Object.assign({ id: K.uid(), kind: 'timer' }, data));
    K.startTimer(data);
    K.closeModal();
  };
  K.acts.timer = (el) => {
    K.timerAction(el.dataset.id, el.dataset.what);
    if (el.dataset.what === 'remove') K.toast('حُذف العداد', true);
  };

  /* القوالب */
  K.modals.templates = {
    title: 'القوالب',
    body: () => {
      const row = (t) => '<div class="item"><button class="grow" data-act="run-tpl" data-id="' + t.id + '"><b>' + K.esc(t.name) + '</b><small>' + K.esc(K.describe(t, t.kind)) + '</small></button>' +
        ['run-tpl:play:تشغيل', 'tpl-edit:edit:تعديل', 'tpl-copy:copy:نسخ', 'tpl-del:trash:حذف'].map((x) => { const [a, i, l] = x.split(':'); return '<button class="iconbtn" data-act="' + a + '" data-id="' + t.id + '" aria-label="' + l + '">' + K.icon(i) + '</button>'; }).join('') + '</div>';
      const part = (kind, title, label) => {
        const list = K.state.templates.filter((t) => t.kind === kind);
        return '<div><div class="sec"><h3>' + title + '</h3>' + K.btn('tpl-new', label, 'plus', 'sm', 'data-kind="' + kind + '"') + '</div>' + (list.length ? list.map(row).join('') : '<p class="empty">لا توجد قوالب.</p>') + '</div>';
      };
      return part('alert', 'تنبيهات', 'قالب تنبيه') + part('timer', 'عدادات', 'قالب عداد') + K.btn('tpl-restore', 'استعادة القوالب الجاهزة', 'reset', 'sm');
    },
  };
  K.acts.templates = () => K.openModal('templates');
  K.acts['run-tpl'] = (el) => { const top = K.topModal(); K.runTemplate(el.dataset.id); if (top && top.name === 'templates') K.closeModal(); };
  K.acts['tpl-new'] = (el) => K.openModal('tplForm', { kind: el.dataset.kind });
  K.acts['tpl-edit'] = (el) => K.openModal('tplForm', { id: el.dataset.id, kind: K.state.templates.find((t) => t.id === el.dataset.id).kind });
  K.acts['tpl-copy'] = (el) => {
    const i = K.state.templates.findIndex((t) => t.id === el.dataset.id);
    const c = Object.assign({}, K.state.templates[i], { id: K.uid() });
    c.name += ' (نسخة)';
    K.state.templates.splice(i + 1, 0, c);
    K.changed();
    K.refreshModal();
  };
  K.acts['tpl-del'] = (el) => {
    const t = K.state.templates.find((x) => x.id === el.dataset.id);
    K.confirm({ title: 'حذف القالب', text: 'حذف «' + t.name + '»؟', ok: 'حذف', danger: true }, () => {
      K.state.templates = K.state.templates.filter((x) => x.id !== t.id);
      K.state.settings.quick = K.state.settings.quick.filter((q) => q !== t.id);
      K.changed();
      K.refreshModal();
    });
  };
  K.acts['tpl-restore'] = () => {
    const have = new Set(K.state.templates.map((t) => t.id));
    const add = K.defaultTemplates().filter((t) => !have.has(t.id));
    K.state.templates.push(...add);
    K.changed();
    K.refreshModal();
    K.toast(add.length ? 'أُعيدت القوالب المحذوفة' : 'كل القوالب الجاهزة موجودة');
  };
  K.modals.tplForm = {
    title: (p) => (p.id ? 'تعديل قالب' : 'قالب جديد'),
    body: (p) => {
      const t = K.state.templates.find((x) => x.id === p.id) || {};
      return formWrap('tpl', p.kind === 'timer' ? timerFields(t) : alertFields(t), 'حفظ القالب');
    },
  };
  K.forms.tpl = (d) => {
    const { id, kind } = K.topModal().params;
    const data = kind === 'timer' ? readTimer(d) : readAlert(d);
    if (!data) return;
    const i = K.state.templates.findIndex((t) => t.id === id);
    const item = Object.assign({ id: id || K.uid(), kind }, data);
    if (i >= 0) K.state.templates[i] = item; else K.state.templates.push(item);
    K.changed();
    K.closeModal();
  };

  /* ───── القرعة ───── */
  const randInt = (n) => {
    const limit = Math.floor(4294967296 / n) * n;
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  };
  const sample = (list, n) => {
    const a = list.slice();
    for (let i = 0; i < n; i++) { const j = i + randInt(a.length - i); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  };
  K.drawFrom = (g) => {
    const pool = g.items.map((x, i) => i).filter((i) => !g.items[i].off);
    const n = Math.min(Math.max(1, g.count), pool.length);
    const prevUsed = g.used.slice();
    let picks;
    let cycled = false;
    if (!g.noRepeat) picks = sample(pool, n);
    else {
      const avail = pool.filter((i) => !g.used.includes(i));
      picks = sample(avail, Math.min(n, avail.length));
      if (picks.length < n) {
        cycled = true;
        const more = sample(pool.filter((i) => !picks.includes(i)), n - picks.length);
        picks = picks.concat(more);
        g.used = more;
      } else g.used = g.used.concat(picks);
    }
    g.last = picks;
    g.prevUsed = prevUsed;
    return { picks, cycled };
  };
  const current = () => K.state.draws.find((g) => g.id === K.state.ui.drawId) || K.state.draws[0];
  let rolling = null;
  const names = (g, ids) => ids.filter((i) => g.items[i]).map((i) => '<b>' + K.esc(g.items[i].text) + '</b>').join('');

  K.modals.draw = {
    title: 'القرعة العشوائية',
    body: () => {
      const g = current();
      const chips = '<div class="chips">' + K.state.draws.map((x) => '<button class="chip' + (g && x.id === g.id ? ' on' : '') + '" data-act="draw-group" data-id="' + x.id + '">' + K.esc(x.name) + '</button>').join('') +
        '<button class="chip" data-act="draw-new">' + K.icon('plus') + 'قرعة جديدة</button></div>';
      if (!g) return chips + '<p class="empty">أنشئ قرعة واكتب خياراتها.</p>';
      const active = g.items.filter((x) => !x.off).length;
      const left = g.items.filter((x, i) => !x.off && !g.used.includes(i)).length;
      return chips + '<div class="result" id="drawResult" aria-live="polite">' + (g.last.length ? names(g, g.last) : '<span class="empty">اضغط «اسحب» لإظهار النتيجة</span>') + '</div>' +
        '<button class="btn primary block" data-act="draw-go" style="min-height:54px;font-size:19px" ' + (active ? '' : 'disabled') + '>' + K.icon('shuffle') + 'اسحب</button>' +
        '<div class="row">' + (g.last.length ? K.btn('draw-redo', 'أعد هذه القرعة', 'reset', 'sm') : '') + K.btn('draw-reset', 'بدء دورة جديدة', 'undo', 'sm') + '</div>' +
        '<div class="row"><span>عدد المسحوبين</span><button class="iconbtn" data-act="draw-count" data-d="-1" aria-label="أقل">' + K.icon('minus') + '</button><b>' + g.count + '</b><button class="iconbtn" data-act="draw-count" data-d="1" aria-label="أكثر">' + K.icon('plus') + '</button></div>' +
        K.check('noRepeat', g.noRepeat, 'لا تكرر حتى تنتهي كل الخيارات' + (g.noRepeat ? ' (المتبقي ' + left + ' من ' + active + ')' : ''), 'data-draw-repeat') +
        '<div><small>اضغط على خيار لاستبعاده أو إعادته</small><div class="chips">' + g.items.map((x, i) => '<button class="chip' + (x.off ? ' off' : '') + '" data-act="draw-toggle" data-i="' + i + '">' + K.esc(x.text) + (g.noRepeat && g.used.includes(i) ? ' ✓' : '') + '</button>').join('') + '</div></div>' +
        K.btn('draw-edit', 'تعديل الخيارات', 'edit');
    },
  };
  K.acts.draw = () => K.openModal('draw');
  const after = () => { K.save(); K.refreshModal(); };
  K.acts['draw-group'] = (el) => { if (rolling) return; K.state.ui.drawId = el.dataset.id; after(); };
  K.acts['draw-count'] = (el) => { const g = current(); g.count = Math.max(1, Math.min(g.items.length || 1, g.count + Number(el.dataset.d))); after(); };
  K.acts['draw-toggle'] = (el) => { if (rolling) return; const x = current().items[Number(el.dataset.i)]; x.off = !x.off; current().last = []; after(); };
  K.acts['draw-reset'] = () => { if (rolling) return; const g = current(); g.used = []; g.last = []; after(); K.toast('بدأت دورة جديدة'); };
  const roll = () => {
    const g = current();
    if (rolling || !g || !g.items.some((x) => !x.off)) return;
    const { cycled } = K.drawFrom(g);
    K.save(); /* النتيجة محفوظة قبل بدء الحركة */
    const box = K.$('drawResult');
    const pool = g.items.filter((x) => !x.off);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let n = still ? 0 : 12;
    const step = () => {
      if (n-- > 0 && box.isConnected) {
        box.classList.add('rolling');
        box.innerHTML = '<b>' + K.esc(pool[randInt(pool.length)].text) + '</b>';
        rolling = setTimeout(step, 75);
      } else {
        rolling = null;
        K.buzz(60);
        if (K.topModal() && K.topModal().name === 'draw') K.refreshModal();
        if (cycled) K.toast('انتهت الخيارات فبدأت دورة جديدة');
      }
    };
    step();
  };
  K.acts['draw-go'] = roll;
  K.acts['draw-redo'] = () => { if (rolling) return; const g = current(); g.used = (g.prevUsed || []).slice(); roll(); };
  K.acts['draw-new'] = () => K.openModal('drawForm');
  K.acts['draw-edit'] = () => K.openModal('drawForm', { id: current().id });

  K.modals.drawForm = {
    title: (p) => (p.id ? 'تعديل القرعة' : 'قرعة جديدة'),
    body: (p) => {
      const g = K.state.draws.find((x) => x.id === p.id);
      return '<form data-form="draw" style="display:flex;flex-direction:column;gap:10px">' +
        K.field('اسم المجموعة', K.input('name', g ? g.name : '', 'type="text" maxlength="30" placeholder="مثال: لاعبو الخميس"')) +
        K.field('الخيارات (كل خيار في سطر)', '<textarea name="items" id="drawItems">' + K.esc(g ? g.items.map((x) => x.text).join('\n') : '') + '</textarea>') +
        '<details><summary>توليد أرقام</summary><div><div class="two">' + K.field('من', '<input type="number" id="numFrom" value="1">') + K.field('إلى', '<input type="number" id="numTo" value="20">') + '</div>' +
        '<button type="button" class="btn" data-act="draw-numbers">ضع الأرقام في القائمة</button></div></details>' +
        '<button class="btn primary">حفظ المجموعة</button></form>' + (g ? K.btn('draw-del', 'حذف المجموعة', 'trash', 'danger') : '');
    },
  };
  K.acts['draw-numbers'] = () => {
    const a = Math.round(Number(K.$('numFrom').value));
    const b = Math.round(Number(K.$('numTo').value));
    if (!(b >= a) || b - a >= 500) return K.toast('حدّد نطاقًا صحيحًا (حتى 500 رقم)');
    K.$('drawItems').value = Array.from({ length: b - a + 1 }, (_, i) => a + i).join('\n');
  };
  K.forms.draw = (d) => {
    const items = d.items.split(/\n/).map((x) => x.trim()).filter(Boolean);
    if (!items.length) return K.toast('اكتب خيارًا واحدًا على الأقل');
    const id = K.topModal().params.id;
    const old = K.state.draws.find((g) => g.id === id);
    const g = {
      id: id || K.uid(), name: d.name.trim() || 'قرعة مخصصة', noRepeat: old ? old.noRepeat : true,
      count: Math.min(old ? old.count : 1, items.length),
      items: items.map((text) => ({ text, off: !!(old && old.items.find((x) => x.text === text && x.off)) })), used: [], last: [],
    };
    if (old) K.state.draws[K.state.draws.indexOf(old)] = g; else K.state.draws.push(g);
    K.state.ui.drawId = g.id;
    K.save();
    K.closeModal();
  };
  K.acts['draw-del'] = () => {
    const id = K.topModal().params.id;
    const g = K.state.draws.find((x) => x.id === id);
    K.confirm({ title: 'حذف المجموعة', text: 'حذف «' + g.name + '»؟', ok: 'حذف', danger: true }, () => {
      K.state.draws = K.state.draws.filter((x) => x.id !== id);
      K.save();
      K.closeModal();
    });
  };

  /* ───── ضربات الجزاء ───── */
  K.modals.pens = {
    title: 'ضربات الجزاء',
    body: () => {
      const m = K.state.match;
      const p = m.pens;
      const st = T.pens(p);
      let h = '<div class="row"><span>عدد الركلات</span>' + [3, 5].map((n) => '<button class="chip' + (p.count === n ? ' on' : '') + '" data-act="pen-count" data-n="' + n + '">' + n + '</button>').join('') +
        '<input type="number" min="1" max="30" value="' + p.count + '" data-pen-count aria-label="عدد مخصص" style="width:84px"></div>';
      if (!p.kicks.length) h += '<div class="row"><span>يبدأ</span>' + [0, 1].map((i) => '<button class="chip' + (p.first === i ? ' on' : '') + '" data-act="pen-first" data-i="' + i + '">' + K.esc(m.teams[i]) + '</button>').join('') + '</div>';
      if (st.winner != null) h += '<div class="winner">الفائز: ' + K.esc(m.teams[st.winner]) + '</div>';
      else if (st.sudden) h += '<p style="margin:0;text-align:center;color:var(--warn);font-weight:800">تعادل: ركلات إضافية حتى الحسم</p>';
      h += '<div class="pens">' + [0, 1].map((i) => {
        const kicks = p.kicks.map((k, idx) => ({ k, idx })).filter((x) => x.k.team === i);
        let slots = Math.max(p.count, st.taken[i]);
        if (st.next === i && st.taken[i] >= slots) slots++;
        let dots = '';
        for (let s = 0; s < slots; s++) {
          const x = kicks[s];
          dots += x ? '<button class="kick ' + (x.k.scored ? 'in' : 'out') + '" data-act="pen-flip" data-idx="' + x.idx + '" aria-label="ركلة ' + (s + 1) + (x.k.scored ? ' ناجحة' : ' ضائعة') + '، اضغط للتعديل">' + K.icon(x.k.scored ? 'check' : 'x') + '</button>'
            : '<span class="kick">' + (s + 1) + '</span>';
        }
        const dis = st.next === i ? '' : 'disabled';
        return '<div class="pen-col' + (st.next === i ? ' turn' : '') + '" style="--c:var(--' + (i ? 'b' : 'a') + ')"><b>' + K.esc(m.teams[i]) + '</b><span class="score">' + st.score[i] + '</span><div class="kicks">' + dots + '</div>' +
          K.btn('pen-kick', 'هدف', 'check', 'primary block', 'data-team="' + i + '" data-ok="1" ' + dis) + K.btn('pen-kick', 'ضائعة', 'x', 'danger block', 'data-team="' + i + '" data-ok="0" ' + dis) + '</div>';
      }).join('') + '</div>';
      return h + (p.kicks.length ? '<div class="row">' + K.btn('pen-back', 'تراجع عن آخر ركلة', 'undo') + K.btn('pen-clear', 'مسح الركلات', 'trash', 'danger') + '</div><small>اضغط على دائرة أي ركلة لتبديل نتيجتها.</small>' : '');
    },
  };
  K.acts.pens = () => K.openModal('pens');
  const pens = (label, fn) => { K.commit(label, () => fn(K.state.match.pens)); K.refreshModal(); };
  K.setPenCount = (n) => { if (n >= 1 && n <= 30) pens('عدد الركلات', (p) => { p.count = n; }); };
  K.acts['pen-count'] = (el) => K.setPenCount(Number(el.dataset.n));
  K.acts['pen-first'] = (el) => pens('بادئ الركلات', (p) => { p.first = Number(el.dataset.i); });
  K.acts['pen-kick'] = (el) => { K.buzz(40); pens('ركلة جزاء', (p) => { p.kicks.push({ team: Number(el.dataset.team), scored: el.dataset.ok === '1', t: Date.now() }); }); };
  K.acts['pen-flip'] = (el) => { pens('تعديل ركلة', (p) => { const k = p.kicks[Number(el.dataset.idx)]; k.scored = !k.scored; }); K.toast('عُدّلت الركلة', true); };
  K.acts['pen-back'] = () => pens('حذف آخر ركلة', (p) => { p.kicks.pop(); });
  K.acts['pen-clear'] = () => K.confirm({ title: 'مسح الركلات', text: 'مسح كل ركلات الجزاء المسجلة لهذه المباراة؟', ok: 'مسح', danger: true }, () => pens('مسح الركلات', (p) => { p.kicks = []; }));
})();
