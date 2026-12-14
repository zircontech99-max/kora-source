/* حسابات الوقت: دوال نقية تعتمد على الطوابع الزمنية فقط (لا عدّ تنازلي) */
(function (root) {
  const K = (root.K = root.K || {});
  const T = (K.time = {});

  /* زمن المباراة المنقضي = مجموع فترات التشغيل */
  T.elapsed = (m, now) => m.segments.reduce((a, s) => a + Math.max(0, (s.end ?? now) - s.start), 0);
  T.stoppageMs = (s, now) => Math.max(0, (s.end ?? now) - s.start);
  T.lost = (m, now) => m.stoppages.reduce((a, s) => a + T.stoppageMs(s, now), 0);
  T.playElapsed = (m, now) => Math.max(0, T.elapsed(m, now) - T.lost(m, now));
  T.openStoppage = (m) => m.stoppages.find((s) => s.end == null) || null;
  T.regularMs = (m) => (m.baseSec + m.extraSec) * 1000;
  T.totalMs = (m) => T.regularMs(m) + m.injurySec * 1000;
  T.suggestions = (lostMs) => { const n = Math.floor(lostMs / 60000); return [n, n + 1]; };

  /* فترات اللعب الفعلي = فترات التشغيل ناقص فترات التوقف */
  T.playIntervals = (m, now) => {
    const out = [];
    for (const seg of m.segments) {
      let from = seg.start;
      const to = seg.end ?? now;
      const stops = m.stoppages.filter((s) => (s.end ?? now) > seg.start && s.start < to).sort((a, b) => a.start - b.start);
      for (const s of stops) {
        if (s.start > from) out.push([from, s.start]);
        from = Math.max(from, s.end ?? now);
      }
      if (to > from) out.push([from, to]);
    }
    return out;
  };

  /* الوقت الفعلي (ساعة الحائط) الذي بلغ فيه المؤقت قيمة معيّنة */
  T.wallAt = (m, ms, now, playOnly) => {
    const list = playOnly ? T.playIntervals(m, now) : m.segments.map((s) => [s.start, s.end ?? now]);
    let acc = 0;
    for (const [a, b] of list) {
      if (acc + (b - a) >= ms) return a + (ms - acc);
      acc += b - a;
    }
    return now;
  };

  /* توقيت يظهر في التقرير: 07:12 أو 15:00+01:10 في الوقت بدل الضائع */
  T.stamp = (m, matchMs) => {
    const reg = T.regularMs(m);
    return m.injurySec > 0 && matchMs > reg ? K.fmt(reg) + '+' + K.fmt(matchMs - reg) : K.fmt(matchMs);
  };

  /* التنبيهات المستحقة الآن ولم تُطلق بعد */
  T.dueAlerts = (alerts, m, now) => {
    const out = [];
    if (!m.startedAt) return out;
    for (const a of alerts) {
      if (a.basis !== 'elapsed' && a.basis !== 'remaining') continue;
      const clock = a.inStoppage ? T.elapsed(m, now) : T.playElapsed(m, now);
      const at = a.atSec * 1000;
      const total = T.totalMs(m);
      const targets = [];
      if (!a.repeat) {
        const t = a.basis === 'elapsed' ? at : total - at;
        if (t >= 0) targets.push([a.id, t]);
      } else if (at > 0) {
        if (a.basis === 'elapsed') {
          for (let k = 1; k * at <= clock; k++) targets.push([a.id + ':' + k, k * at]);
        } else {
          for (let k = 1; total - k * at > 0; k++) targets.push([a.id + ':r' + k, total - k * at]);
        }
      }
      for (const [key, target] of targets) {
        if (target <= clock && target >= (a.since || 0) && !m.fired[key]) out.push({ alert: a, key, target });
      }
    }
    return out.sort((x, y) => x.target - y.target);
  };

  /* أقرب تنبيه قادم (للعرض على الشاشة) */
  T.nextAlert = (alerts, m, now) => {
    let best = null;
    for (const a of alerts) {
      if (a.basis !== 'elapsed' && a.basis !== 'remaining') continue;
      const clock = a.inStoppage ? T.elapsed(m, now) : T.playElapsed(m, now);
      const at = a.atSec * 1000;
      const total = T.totalMs(m);
      let target = null;
      if (!a.repeat) {
        const t = a.basis === 'elapsed' ? at : total - at;
        if (!m.fired[a.id] && t > clock) target = t;
      } else if (at > 0) {
        if (a.basis === 'elapsed') target = (Math.floor(clock / at) + 1) * at;
        else { const k = Math.ceil((total - clock) / at) - 1; if (k >= 1) target = total - k * at; }
      }
      if (target != null && (!best || target - clock < best.in)) best = { alert: a, in: target - clock };
    }
    return best;
  };

  T.timerRemaining = (t, now) => Math.max(0, t.durationMs - t.accumMs - (t.status === 'running' ? now - t.runStart : 0));

  T.score = (m) => [0, 1].map((i) => m.goals.filter((g) => g.team === i).length);

  /* حالة ضربات الجزاء: الحسم المبكر ثم الموت المفاجئ */
  T.pens = (p) => {
    const taken = [0, 0];
    const score = [0, 0];
    for (const k of p.kicks) { taken[k.team]++; if (k.scored) score[k.team]++; }
    const n = p.count;
    let winner = null;
    if (taken[0] <= n && taken[1] <= n) {
      for (const i of [0, 1]) if (score[i] > score[1 - i] + (n - taken[1 - i])) winner = i;
    }
    if (winner == null && taken[0] === taken[1] && taken[0] >= n && score[0] !== score[1]) winner = score[0] > score[1] ? 0 : 1;
    const sudden = taken[0] >= n && taken[1] >= n && (winner == null || Math.max(...taken) > n);
    const next = winner != null ? null : taken[0] === taken[1] ? p.first : taken[0] < taken[1] ? 0 : 1;
    return { taken, score, winner, sudden, next };
  };

  if (typeof module !== 'undefined') module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
