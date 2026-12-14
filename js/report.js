/* التقرير: يُشتق من بيانات المباراة نفسها، فلا يختلف عنها بعد أي تعديل */
(function () {
  const K = window.K;
  const T = K.time;

  K.timeline = (m) => {
    const out = m.log.filter((e) => !['stop-play', 'resume-play'].includes(e.type)).slice();
    for (const s of m.stoppages) {
      out.push({ t: s.start, matchMs: s.matchMs, text: 'توقف اللعب' });
      if (s.end != null) out.push({ t: s.end, matchMs: s.matchMs + (s.end - s.start), text: 'استئناف اللعب (مدة التوقف ' + K.fmt(s.end - s.start) + ')' });
    }
    const run = [0, 0];
    for (const g of m.goals.slice().sort((a, b) => a.t - b.t)) {
      run[g.team]++;
      out.push({ t: g.t, matchMs: g.matchMs, text: 'هدف ' + m.teams[g.team] + (g.scorer ? ' · ' + g.scorer : '') + ' (' + run[0] + ' - ' + run[1] + ')' });
    }
    m.pens.kicks.forEach((k) => out.push({ t: k.t, matchMs: null, text: 'ركلة جزاء ' + m.teams[k.team] + ': ' + (k.scored ? 'هدف' : 'ضائعة') }));
    return out.sort((a, b) => a.t - b.t);
  };

  K.scoreLine = (m) => { const s = T.score(m); return m.teams[0] + ' ' + s[0] + ' - ' + s[1] + ' ' + m.teams[1]; };
  K.penLine = (m) => {
    if (!m.pens.kicks.length) return '';
    const p = T.pens(m.pens);
    return p.score[0] + ' - ' + p.score[1] + (p.winner != null ? ' (الفائز: ' + m.teams[p.winner] + ')' : '');
  };

  K.summary = (m, now) => {
    const rows = [
      ['بداية المباراة', m.startedAt ? K.clockTime(m.startedAt) : 'لم تبدأ'],
      ['الوقت الأساسي', K.ltr(K.fmt(m.baseSec * 1000))],
      [m.status === 'finished' ? 'النتيجة النهائية' : 'النتيجة الحالية', K.esc(K.scoreLine(m))],
      ['الوقت المهدر', K.ltr(K.fmt(T.lost(m, now)))],
    ];
    if (m.pens.kicks.length) rows.push(['ضربات الجزاء', K.esc(K.penLine(m))]);
    return rows;
  };

  const details = (m, now) => [
    ['وقت البداية', m.startedAt ? K.clockTime(m.startedAt) : '—'],
    ['وقت النهاية', m.endedAt ? K.clockTime(m.endedAt) : '—'],
    ['المدة الإجمالية', m.startedAt ? K.fmt((m.endedAt ?? now) - m.startedAt) : '—'],
    ['زمن المباراة المنقضي', K.fmt(T.elapsed(m, now))],
    ['الوقت الأساسي', K.fmt(m.baseSec * 1000)],
    ['الوقت المضاف', (m.extraSec < 0 ? '-' : '') + K.fmt(Math.abs(m.extraSec) * 1000)],
    ['الوقت بدل الضائع', K.fmt(m.injurySec * 1000)],
    ['الوقت المهدر', K.fmt(T.lost(m, now))],
  ];

  const sections = (m, now) => {
    const stamp = (ms) => (ms == null ? '—' : T.stamp(m, ms));
    const pick = (types) => m.log.filter((e) => types.includes(e.type)).sort((a, b) => a.t - b.t).map((e) => [stamp(e.matchMs), e.text]);
    return [
      ['فترات التوقف', m.stoppages.map((s, i) => [stamp(s.matchMs), 'توقف ' + (i + 1) + ': ' + K.fmt(T.stoppageMs(s, now)) + (s.end == null ? ' (مستمر)' : '')])],
      ['الأهداف', m.goals.map((g) => [stamp(g.matchMs), m.teams[g.team] + (g.scorer ? ' · ' + g.scorer : '')])],
      ['التنبيهات', pick(['alert'])],
      ['العدادات', pick(['timer-start', 'timer-end'])],
      ['ضربات الجزاء', m.pens.kicks.length ? m.pens.kicks.map((k, i) => [String(i + 1), m.teams[k.team] + ': ' + (k.scored ? 'هدف' : 'ضائعة')]).concat([['', 'النتيجة: ' + K.penLine(m)]]) : []],
      ['السجل الزمني الكامل', K.timeline(m).map((e) => [K.clockTime(e.t), e.text + (e.matchMs != null ? ' [' + stamp(e.matchMs) + ']' : '')])],
    ];
  };

  const list = (rows) => '<ul class="log">' + rows.map(([a, b]) => '<li><time>' + K.esc(a) + '</time><span>' + K.esc(b) + '</span></li>').join('') + '</ul>';

  K.summaryHTML = (m, now) => K.summary(m, now).map(([a, b]) => '<span>' + a + '</span><span>' + b + '</span>').join('');

  K.detailsHTML = (m, now) => {
    let h = '<div class="summary" style="padding-inline:0">' + details(m, now).map(([a, b]) => '<span>' + a + '</span><span>' + '<bdi>' + K.esc(b) + '</bdi>' + '</span>').join('') + '</div>';
    for (const [title, rows] of sections(m, now)) if (rows.length) h += '<div><h3>' + title + '</h3>' + list(rows) + '</div>';
    return h;
  };

  K.reportText = (m, title) => {
    const now = Date.now();
    const out = [title || 'تقرير المباراة', K.scoreLine(m)];
    if (m.startedAt) out.push(K.dateLabel(m.startedAt));
    out.push('');
    for (const [a, b] of details(m, now)) out.push(a + ': ' + b);
    for (const [t, rows] of sections(m, now)) {
      if (!rows.length) continue;
      out.push('', '— ' + t + ' —');
      for (const [a, b] of rows) out.push((a ? a + '  ' : '') + b);
    }
    return out.join('\n');
  };

  K.sessionSummary = (matches) => {
    const scorers = {};
    let goals = 0;
    const wins = {};
    let draws = 0;
    for (const m of matches) {
      goals += m.goals.length;
      for (const g of m.goals) if (g.scorer) scorers[g.scorer] = (scorers[g.scorer] || 0) + 1;
      const s = T.score(m);
      const p = m.pens.kicks.length ? T.pens(m.pens).winner : null;
      const w = s[0] !== s[1] ? (s[0] > s[1] ? 0 : 1) : p;
      if (w == null) draws++; else wins[m.teams[w]] = (wins[m.teams[w]] || 0) + 1;
    }
    const lines = [['عدد المباريات', matches.length], ['عدد الأهداف', goals]];
    for (const [team, n] of Object.entries(wins)) lines.push(['انتصارات ' + team, n]);
    if (draws) lines.push(['تعادلات', draws]);
    const top = Object.entries(scorers).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (top.length) lines.push(['الهدافون', top.map(([n, c]) => n + ' (' + c + ')').join('، ')]);
    return lines;
  };

  K.sessionText = (s) => {
    const out = ['ملخص جلسة ' + K.dateLabel(s.createdAt), ''];
    for (const [a, b] of K.sessionSummary(s.matches)) out.push(a + ': ' + b);
    s.matches.forEach((m, i) => out.push('', '════════', K.reportText(m, 'المباراة ' + (i + 1))));
    return out.join('\n');
  };

  /* تاريخ الجلسة هو تاريخ أول مباراة فيها */
  K.sessionDate = (s) => (s.matches[0] && s.matches[0].startedAt) || s.createdAt;
})();
