/* أفعال المباراة: كل فعل يُحفظ فورًا ويمكن التراجع عنه */
(function () {
  const K = window.K;
  const T = K.time;
  const AUTO = ['alert', 'timer-end', 'timeup'];

  const M = () => K.state.match;

  K.log = (type, text, extra) => {
    const m = M();
    const now = Date.now();
    const e = Object.assign({ id: K.uid(), type, text, t: now, matchMs: m.startedAt ? T.elapsed(m, now) : null }, extra);
    if (!m.log.some((x) => x.id === e.id)) m.log.push(e);
  };

  /* نفّذ تعديلًا مع لقطة للتراجع */
  K.commit = (label, fn) => {
    const s = K.state;
    const snap = JSON.stringify({ match: s.match, timers: s.timers, alerts: s.alerts });
    if (fn() === false) return false;
    s.undo.push({ label, snap });
    if (s.undo.length > 20) s.undo.shift();
    K.changed();
    return true;
  };

  K.undo = () => {
    const s = K.state;
    const u = s.undo.pop();
    if (!u) return K.toast('لا يوجد ما يمكن التراجع عنه');
    const prev = JSON.parse(u.snap);
    /* لا تُعد إطلاق تنبيهات سمعتها بالفعل */
    if (prev.match.status !== 'idle' && prev.match.id === s.match.id) {
      Object.assign(prev.match.fired, s.match.fired);
      for (const e of s.match.log) if (AUTO.includes(e.type) && !prev.match.log.some((x) => x.id === e.id)) prev.match.log.push(e);
    }
    Object.assign(s, prev);
    K.changed();
    K.toast('تم التراجع عن: ' + u.label);
  };

  const closeSegment = (m, now) => { const s = m.segments[m.segments.length - 1]; if (s && s.end == null) s.end = now; };
  const closeStoppage = (m, now) => {
    const s = T.openStoppage(m);
    if (!s) return false;
    s.end = now;
    K.log('resume-play', 'استئناف اللعب بعد توقف ' + K.fmt(now - s.start));
    return true;
  };

  /* العدادات المرتبطة باللعب */
  K.holdTimers = (now) => {
    for (const t of K.state.timers) {
      if (t.followPlay && t.status === 'running') { t.accumMs += now - t.runStart; t.status = 'paused'; t.auto = true; }
    }
  };
  K.releaseTimers = (now) => {
    for (const t of K.state.timers) {
      if (t.auto && t.status === 'paused') { t.status = 'running'; t.runStart = now; }
      t.auto = false;
    }
  };

  const lifecycleAlerts = (basis) => {
    for (const a of K.state.alerts) {
      if (a.basis !== basis || M().fired[a.id]) continue;
      M().fired[a.id] = 1;
      K.log('alert', 'تنبيه: ' + a.name, { id: 'alert-' + a.id });
      K.notify(a.name, a.sound);
    }
  };

  K.startMatch = () => K.commit('بدء المباراة', () => {
    const m = M();
    if (m.status !== 'idle') return false;
    const now = Date.now();
    m.status = 'running';
    m.startedAt = now;
    m.segments.push({ start: now, end: null });
    K.log('start', 'بداية المباراة', { matchMs: 0 });
    lifecycleAlerts('start');
  });

  K.togglePause = () => {
    const m = M();
    if (m.status === 'running') {
      K.commit('إيقاف المباراة', () => {
        const now = Date.now();
        closeStoppage(m, now);
        closeSegment(m, now);
        m.status = 'paused';
        K.holdTimers(now);
        K.log('pause', 'إيقاف المباراة مؤقتًا');
      });
    } else if (m.status === 'paused') {
      K.commit('استئناف المباراة', () => {
        const now = Date.now();
        m.segments.push({ start: now, end: null });
        m.status = 'running';
        K.releaseTimers(now);
        K.log('resume', 'استئناف المباراة');
      });
    } else if (m.status === 'idle') K.startMatch();
  };

  K.toggleStoppage = () => {
    const m = M();
    if (m.status !== 'running') return K.toast(m.status === 'paused' ? 'المباراة متوقفة بالكامل، استأنفها أولًا' : 'ابدأ المباراة أولًا');
    const open = T.openStoppage(m);
    K.buzz(40);
    K.commit(open ? 'استئناف اللعب' : 'إيقاف اللعب', () => {
      const now = Date.now();
      if (open) { closeStoppage(m, now); K.releaseTimers(now); }
      else {
        m.stoppages.push({ id: K.uid(), start: now, end: null, matchMs: T.elapsed(m, now) });
        K.log('stop-play', 'توقف اللعب');
        K.holdTimers(now);
      }
    });
  };

  K.endMatch = () => K.commit('إنهاء المباراة', () => {
    const m = M();
    if (m.status !== 'running' && m.status !== 'paused') return false;
    const now = Date.now();
    if (closeStoppage(m, now)) K.releaseTimers(now);
    closeSegment(m, now);
    m.status = 'finished';
    m.endedAt = now;
    K.log('end', 'انتهاء المباراة');
    K.clearNotices();
    lifecycleAlerts('end');
    K.play(K.state.settings.sounds.end);
  });

  K.addGoal = (team) => {
    const m = M();
    if (m.status === 'idle') return K.toast('اضغط «بدء المباراة» قبل تسجيل الأهداف');
    if (m.status === 'finished') return K.openModal('score');
    const id = K.uid();
    K.commit('هدف ' + m.teams[team], () => {
      const now = Date.now();
      m.goals.push({ id, team, t: now, matchMs: T.elapsed(m, now), scorer: '' });
    });
    K.play(K.state.settings.sounds.goal);
    K.buzz([80, 60, 80]);
    K.goalPrompt(id);
  };

  K.setBase = (sec) => K.commit('تغيير مدة المباراة', () => { if (!(sec > 0)) return false; M().baseSec = sec; });

  K.addTime = (sec) => K.commit('تعديل الوقت المضاف', () => {
    const m = M();
    if (m.status === 'finished') return false;
    const next = Math.max(-m.baseSec + 60, m.extraSec + sec);
    if (next === m.extraSec) return false;
    const d = next - m.extraSec;
    m.extraSec = next;
    K.log('add-time', (d > 0 ? 'إضافة ' : 'خصم ') + K.fmt(Math.abs(d) * 1000) + (d > 0 ? ' إلى الوقت الأساسي' : ' من الوقت الأساسي'));
  });

  K.setInjury = (sec) => K.commit('الوقت بدل الضائع', () => {
    const m = M();
    if (m.status === 'finished') return false;
    const now = Date.now();
    m.injurySec = Math.max(0, sec);
    m.injurySetAt = T.elapsed(m, now);
    K.clearNotices();
    K.log('injury', m.injurySec ? 'الحكم يحتسب ' + K.fmt(m.injurySec * 1000) + ' وقتًا بدل ضائع' : 'إلغاء الوقت بدل الضائع');
  });

  /* المباراة التالية والجلسة */
  K.archiveCurrent = () => {
    const s = K.state;
    const m = s.match;
    if (!m.startedAt && !m.pens.kicks.length) return false;
    if (m.status === 'running' || m.status === 'paused') K.endMatch();
    s.session.matches.push(K.copy(s.match));
    return true;
  };

  const resetForNew = () => {
    const s = K.state;
    const prevTeams = s.match.teams.slice();
    s.match = K.newMatch(s.settings);
    s.match.teams = prevTeams;
    s.alerts.forEach((a) => { a.since = 0; });
    s.timers = s.timers.filter((t) => t.status !== 'done');
    s.undo = [];
    K.clearNotices();
  };

  K.newMatchNow = () => {
    K.archiveCurrent();
    resetForNew();
    K.changed();
  };

  K.endSession = () => {
    const s = K.state;
    K.archiveCurrent();
    if (!s.session.matches.length) return false;
    s.session.endedAt = Date.now();
    s.history.unshift(s.session);
    s.session = K.newSession();
    resetForNew();
    s.match.teams = s.settings.teams.slice();
    s.alerts = [];
    s.timers = [];
    K.changed();
    return true;
  };

  /* العدادات المستقلة */
  K.startTimer = (cfg) => {
    K.commit('تشغيل ' + cfg.name, () => {
      const t = { id: K.uid(), name: cfg.name, durationMs: cfg.durationSec * 1000, accumMs: 0, runStart: Date.now(), status: 'running', sound: cfg.sound, followPlay: !!cfg.followPlay, run: 1 };
      K.state.timers.push(t);
      if (M().status !== 'finished') K.log('timer-start', 'تشغيل عداد: ' + t.name + ' (' + K.fmt(t.durationMs) + ')');
    });
  };

  K.timerAction = (id, what) => {
    const t = K.state.timers.find((x) => x.id === id);
    if (!t) return;
    const labels = { toggle: 'إيقاف/استئناف عداد', restart: 'إعادة عداد', remove: 'حذف عداد' };
    K.commit(labels[what], () => {
      const x = K.state.timers.find((v) => v.id === id);
      const now = Date.now();
      if (what === 'remove') K.state.timers = K.state.timers.filter((v) => v.id !== id);
      else if (what === 'restart') { x.accumMs = 0; x.runStart = now; x.status = 'running'; x.auto = false; x.run++; }
      else if (x.status === 'running') { x.accumMs += now - x.runStart; x.status = 'paused'; x.auto = false; }
      else if (x.status === 'paused') { x.runStart = now; x.status = 'running'; x.auto = false; }
    });
  };

  /* التنبيهات */
  K.sameAlert = (a, b) => a.name === b.name && a.basis === b.basis && a.atSec === b.atSec && a.repeat === b.repeat;
  K.saveAlert = (data, id) => {
    const dup = K.state.alerts.find((a) => a.id !== id && K.sameAlert(a, data));
    if (dup) { K.toast('هذا التنبيه مُفعّل بالفعل'); return false; }
    return K.commit(id ? 'تعديل تنبيه' : 'إضافة تنبيه', () => {
      const m = M();
      const now = Date.now();
      const since = m.startedAt ? (data.inStoppage ? T.elapsed(m, now) : T.playElapsed(m, now)) : 0;
      const a = Object.assign({}, data, { id: K.uid(), since });
      /* التعديل يُنشئ معرّفًا جديدًا حتى يُطلق التنبيه بتوقيته الجديد */
      const i = K.state.alerts.findIndex((x) => x.id === id);
      if (i >= 0) K.state.alerts[i] = a; else K.state.alerts.push(a);
    });
  };
  K.removeAlert = (id) => K.commit('حذف تنبيه', () => { K.state.alerts = K.state.alerts.filter((a) => a.id !== id); });

  K.runTemplate = (id) => {
    const t = K.state.templates.find((x) => x.id === id);
    if (!t) return;
    if (t.kind === 'timer') { K.startTimer(t); K.toast('بدأ: ' + t.name, true); }
    else if (K.saveAlert({ name: t.name, basis: t.basis, atSec: t.atSec, repeat: t.repeat, sound: t.sound, inStoppage: t.inStoppage })) K.toast('تم تفعيل: ' + t.name, true);
  };

  /* المحرّك: يُستدعى باستمرار ويستدرك ما فات أثناء الخلفية */
  K.tick = () => {
    const s = K.state;
    const m = s.match;
    const now = Date.now();
    let changed = false;

    if (m.status === 'running') {
      const due = T.dueAlerts(s.alerts, m, now);
      for (const d of due) {
        m.fired[d.key] = 1;
        K.log('alert', 'تنبيه: ' + d.alert.name, { id: 'alert-' + d.key, t: T.wallAt(m, d.target, now, !d.alert.inStoppage), matchMs: d.alert.inStoppage ? d.target : T.elapsed(m, now) });
        K.notify(d.alert.name, d.alert.sound);
        changed = true;
      }
      const el = T.elapsed(m, now);
      const mark = (key, target, text, title, sticky) => {
        if (m.fired[key] || el < target) return;
        m.fired[key] = 1;
        K.log('timeup', text, { id: key, t: T.wallAt(m, target, now), matchMs: target });
        if (title) K.notify(title, s.settings.sounds.end, sticky);
        changed = true;
      };
      const reg = T.regularMs(m);
      const injuryReady = m.injurySec > 0;
      mark('reg-' + reg, reg, 'انتهاء الوقت الأساسي', injuryReady ? 'انتهى الوقت الأساسي، بدأ الوقت بدل الضائع' : 'انتهى الوقت الأساسي', true);
      if (injuryReady) {
        mark('inj-' + reg, Math.max(reg, m.injurySetAt), 'بداية الوقت بدل الضائع');
        mark('tot-' + T.totalMs(m), T.totalMs(m), 'انتهاء الوقت بدل الضائع', 'انتهى الوقت بدل الضائع', true);
      }
    }

    for (const t of s.timers) {
      if (t.status === 'running' && T.timerRemaining(t, now) <= 0) {
        const endedAt = t.runStart + (t.durationMs - t.accumMs);
        t.status = 'done';
        t.accumMs = t.durationMs;
        if (m.status !== 'finished') K.log('timer-end', 'انتهاء عداد: ' + t.name, { id: 'tend-' + t.id + '-' + t.run, t: endedAt, matchMs: m.startedAt ? T.elapsed(m, endedAt) : null });
        K.notify('انتهى: ' + t.name, t.sound === 'default' ? s.settings.sounds.timer : t.sound);
        changed = true;
      }
    }
    if (changed) K.changed();
  };
})();
