/* أصوات مولّدة (WebAudio) + اهتزاز + إبقاء الشاشة مضاءة */
(function () {
  const K = window.K;
  let ctx = null;
  let lock = null;

  K.SOUNDS = { whistle: 'صافرة', beep: 'نغمة قصيرة', double: 'نغمتان', chime: 'جرس', horn: 'بوق', none: 'صامت' };
  // [التردد، البداية، المدة، الشكل]
  const NOTES = {
    beep: [[880, 0, 0.25, 'square']],
    double: [[988, 0, 0.18, 'square'], [988, 0.28, 0.18, 'square']],
    chime: [[1319, 0, 0.5, 'sine'], [1047, 0.22, 0.7, 'sine']],
    horn: [[392, 0, 0.5, 'sawtooth'], [494, 0, 0.5, 'sawtooth'], [587, 0.12, 0.55, 'sawtooth']],
    whistle: [[2300, 0, 0.35, 'triangle'], [2450, 0, 0.35, 'triangle'], [2300, 0.5, 0.35, 'triangle'], [2450, 0.5, 0.35, 'triangle'], [2300, 1, 0.9, 'triangle'], [2450, 1, 0.9, 'triangle']],
  };

  K.unlockAudio = () => {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume();
    } catch (e) {}
  };

  K.play = (name) => {
    const s = K.state.settings;
    if (!s.soundOn || !NOTES[name] || !ctx) return;
    try {
      for (const [f, at, dur, type] of NOTES[name]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const t = ctx.currentTime + at;
        o.type = type;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.001, s.volume * 0.35), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    } catch (e) {}
  };

  K.buzz = (pattern) => {
    if (K.state.settings.vibrate && navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) {} }
  };

  K.wakeLock = async () => {
    const want = K.state.settings.wake && K.state.match.status === 'running' && document.visibilityState === 'visible';
    try {
      if (want && !lock && navigator.wakeLock) {
        lock = 'pending';
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      } else if (!want && lock && lock !== 'pending') {
        await lock.release();
        lock = null;
      }
    } catch (e) { lock = null; }
  };
})();
