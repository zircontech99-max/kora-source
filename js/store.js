/* الحالة والحفظ المحلي (LocalStorage) مع نسخة احتياطية */
(function () {
  const K = window.K;
  const KEY = 'kora.state.v1';
  const BAK = KEY + '.bak';

  K.defaultSettings = () => ({
    baseMin: 15,
    teams: ['الفريق الأبيض', 'الفريق الأسود'],
    penCount: 5,
    soundOn: true,
    volume: 0.8,
    vibrate: true,
    sounds: { event: 'beep', goal: 'horn', end: 'whistle', timer: 'double' },
    suggestAt: 'end', // end | before | off
    clockMode: 'elapsed', // elapsed | remaining
    wake: true,
    theme: 'dark',
    quick: ['t30', 't60', 't120'],
    askScorer: true,
  });

  const tpl = (id, kind, name, extra) => Object.assign({ id, kind, name }, extra);
  K.defaultTemplates = () => [
    tpl('a5', 'alert', 'بعد 5 دقائق', { basis: 'elapsed', atSec: 300, repeat: false, sound: 'beep', inStoppage: true }),
    tpl('a2e', 'alert', 'قبل النهاية بدقيقتين', { basis: 'remaining', atSec: 120, repeat: false, sound: 'double', inStoppage: true }),
    tpl('a1e', 'alert', 'قبل النهاية بدقيقة', { basis: 'remaining', atSec: 60, repeat: false, sound: 'double', inStoppage: true }),
    tpl('arep', 'alert', 'كل 5 دقائق', { basis: 'elapsed', atSec: 300, repeat: true, sound: 'beep', inStoppage: true }),
    tpl('t30', 'timer', 'عداد 30 ثانية', { durationSec: 30, sound: 'double', followPlay: false }),
    tpl('t60', 'timer', 'عداد دقيقة', { durationSec: 60, sound: 'double', followPlay: false }),
    tpl('t120', 'timer', 'عداد دقيقتين', { durationSec: 120, sound: 'double', followPlay: false }),
  ];

  const seq = (label, n) => Array.from({ length: n }, (_, i) => label + (i + 1));
  const group = (id, name, items, count) => ({ id, name, count: count || 1, noRepeat: true, items: items.map((text) => ({ text, off: false })), used: [], last: [] });
  const startGroup = () => {
    const g = group('dstart', 'من يبدأ', ['الفريق الأول', 'الفريق الثاني', 'الفريق الثالث', 'الفريق الرابع']);
    g.items[3].off = true;
    return g;
  };
  K.defaultDraws = () => [
    startGroup(),
    group('dnames', 'أسماء اللاعبين', seq('لاعب ', 10), 5),
    group('dshirt', 'ألوان القمصان', ['أحمر', 'أزرق', 'أخضر', 'أبيض', 'أسود', 'أصفر']),
    group('dsym', 'رموز', ['★', '●', '▲', '■', '♦', '♣', '♥', '♠']),
    group('dnum', 'أرقام', seq('', 10)),
  ];

  K.newMatch = (s) => ({
    id: K.uid(),
    teams: s.teams.slice(),
    status: 'idle', // idle | running | paused | finished
    baseSec: Math.round(s.baseMin * 60),
    extraSec: 0,
    injurySec: 0,
    injurySetAt: 0,
    startedAt: null,
    endedAt: null,
    segments: [],
    stoppages: [],
    goals: [],
    log: [],
    fired: {},
    pens: { count: s.penCount, first: 0, kicks: [] },
  });

  K.newSession = () => ({ id: K.uid(), createdAt: Date.now(), matches: [] });

  function fresh() {
    const settings = K.defaultSettings();
    return {
      v: 1, settings, match: K.newMatch(settings), session: K.newSession(), history: [],
      alerts: [], timers: [], templates: K.defaultTemplates(), draws: K.defaultDraws(), undo: [],
      ui: { reportOpen: false, drawId: 'dnames' },
    };
  }
  K.freshState = fresh;

  function normalize(data) {
    const base = fresh();
    const s = Object.assign(base, data);
    s.settings = Object.assign(K.defaultSettings(), data.settings);
    s.settings.sounds = Object.assign(K.defaultSettings().sounds, data.settings && data.settings.sounds);
    const i = s.draws.findIndex((g) => g.id === 'dstart' && g.items.map((x) => x.text).join('|') === 'الفريق الأول|الفريق الثاني');
    if (i >= 0) s.draws[i] = startGroup();
    return s;
  }
  K.validState = (d) => !!(d && d.v === 1 && d.match && Array.isArray(d.match.segments) && d.session && Array.isArray(d.history));
  K.normalizeState = normalize;

  K.storageOk = true;
  K.load = () => {
    for (const key of [KEY, BAK]) {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        if (K.validState(data)) return normalize(data);
      } catch (e) { /* جرّب النسخة الاحتياطية */ }
    }
    return fresh();
  };

  K.save = () => {
    try {
      const prev = localStorage.getItem(KEY);
      if (prev) { try { localStorage.setItem(BAK, prev); } catch (e) { localStorage.removeItem(BAK); } }
      try {
        localStorage.setItem(KEY, JSON.stringify(K.state));
      } catch (e) {
        /* امتلأت المساحة: ضحِّ بالنسخة الاحتياطية وسجل التراجع */
        localStorage.removeItem(BAK);
        K.state.undo = [];
        localStorage.setItem(KEY, JSON.stringify(K.state));
      }
      K.storageOk = true;
    } catch (e) {
      K.storageOk = false;
    }
  };

  K.wipe = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(BAK); } catch (e) {} };
  K.STORAGE_KEY = KEY;
})();
