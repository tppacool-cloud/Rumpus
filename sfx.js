// Sound effects made on the spot with WebAudio. No music and no sound files.
(function () {
  let ac = null, master = null;
  function unlock() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function tone(f, t, d, type = 'sine', v = 0.3, f2) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(t, d, f, v = 0.3, q = 1, f2) {
    const n = Math.floor(ac.sampleRate * d), buf = ac.createBuffer(1, n, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; fl.type = 'bandpass'; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
  }
  const S = {
    join(t) { tone(520, t, 0.12, 'triangle', 0.3, 780); tone(1040, t + 0.09, 0.16, 'triangle', 0.22); },
    jump(t) { tone(330, t, 0.16, 'square', 0.09, 700); },
    bump(t) { tone(160, t, 0.1, 'sine', 0.3, 80); noise(t, 0.06, 900, 0.12); },
    warn(t) { tone(880, t, 0.07, 'square', 0.08); tone(880, t + 0.11, 0.07, 'square', 0.08); },
    drop(t) { tone(240, t, 0.3, 'sawtooth', 0.07, 60); },
    splash(t) { noise(t, 0.5, 1800, 0.4, 0.7, 400); tone(300, t, 0.25, 'sine', 0.2, 90); },
    dash(t) { noise(t, 0.14, 1200, 0.16, 0.8, 3000); },
    pop(t) { tone(700, t, 0.09, 'sine', 0.3, 300); },
    coin(t) { tone(988, t, 0.07, 'square', 0.1); tone(1319, t + 0.07, 0.16, 'square', 0.1); },
    ding(t) { tone(1175, t, 0.18, 'triangle', 0.26); },
    steal(t) { tone(500, t, 0.08, 'square', 0.1, 900); tone(900, t + 0.07, 0.1, 'square', 0.1, 500); },
    boom(t) { noise(t, 0.5, 500, 0.5, 0.6, 80); tone(110, t, 0.4, 'sine', 0.4, 40); },
    buzz(t) { tone(140, t, 0.3, 'sawtooth', 0.16); tone(147, t, 0.3, 'sawtooth', 0.12); },
    thud(t) { tone(120, t, 0.14, 'sine', 0.35, 60); noise(t, 0.07, 500, 0.14); },
    bonk(t) { tone(300, t, 0.12, 'triangle', 0.3, 120); tone(600, t + 0.05, 0.2, 'sine', 0.2, 200); },
    tick(t) { tone(660, t, 0.14, 'triangle', 0.32); },
    go(t) { tone(990, t, 0.4, 'triangle', 0.34); tone(1320, t, 0.4, 'triangle', 0.2); },
    start(t) { [392, 523, 659].forEach((f, i) => tone(f, t + i * 0.08, 0.18, 'triangle', 0.28)); },
    win(t) { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.24, 'triangle', 0.3)); tone(1047, t + 0.45, 0.5, 'triangle', 0.26); },
    fanfare(t) { [392, 392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, 0.22, 'square', 0.1)); noise(t + 1.0, 0.6, 6000, 0.12, 0.5); },
  };
  const last = {};
  window.Sfx = {
    unlock,
    play(name) {
      if (!ac || ac.state !== 'running' || !S[name]) return;
      const now = ac.currentTime;
      if (last[name] && now - last[name] < 0.05) return; // same sound twice at once is just louder
      last[name] = now;
      S[name](now);
    },
  };
})();
