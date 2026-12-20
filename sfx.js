// Sound effects made on the spot with WebAudio. No music and no sound files.
(function () {
  let ac = null, master = null, bus = null, NB = null, P = 1;
  function unlock() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      master = ac.createGain(); master.gain.value = 0.6;
      master.connect(comp); comp.connect(ac.destination);
      bus = ac.createGain(); bus.connect(master);
      // a little room echo so nothing sounds dry
      const len = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      const verb = ac.createConvolver(), send = ac.createGain();
      verb.buffer = ir; send.gain.value = 0.16;
      bus.connect(send); send.connect(verb); verb.connect(master);
      NB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = NB.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      if (wantAmb) ambience(wantAmb);
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function tone(f, t, d, type = 'sine', v = 0.3, f2, out) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f * P, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2 * P, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out || bus); o.start(t); o.stop(t + d + 0.05);
    return o;
  }
  function noise(t, d, f, v = 0.3, q = 1, f2, type = 'bandpass', attack = 0.004) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = NB; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random() * 1.5, d + 0.05);
  }
  const R = (a, b) => a + Math.random() * (b - a);
  function claps(t, d, n, v = 0.1) { // a crowd clapping: lots of tiny cracks, thick at the start, thinning out
    for (let i = 0; i < n; i++) { const k = Math.pow(Math.random(), 1.6); noise(t + 0.05 + k * d, R(0.012, 0.03), R(900, 2600), v * R(0.4, 1) * (1 - k * 0.7), 1.4); }
  }
  const S = {
    join(t) { tone(520, t, 0.12, 'triangle', 0.3, 780); tone(1040, t + 0.09, 0.16, 'triangle', 0.22); tone(1560, t + 0.17, 0.2, 'sine', 0.12); },
    jump(t) { tone(R(310, 350), t, 0.16, 'square', 0.08, 700); noise(t, 0.08, 900, 0.05, 0.8, 2200); },
    bump(t) { tone(R(150, 175), t, 0.1, 'sine', 0.32, 80); noise(t, 0.06, 900, 0.14); },
    warn(t) { tone(880, t, 0.07, 'square', 0.08); tone(880, t + 0.11, 0.07, 'square', 0.08); },
    drop(t) { tone(R(220, 260), t, 0.3, 'sawtooth', 0.06, 60); noise(t, 0.2, 300, 0.1, 0.7, 90); },
    splash(t) { noise(t, 0.55, 1800, 0.42, 0.7, 400); noise(t + 0.05, 0.4, 3600, 0.16, 0.9, 1500); tone(300, t, 0.25, 'sine', 0.2, 90); for (let i = 0; i < 4; i++) tone(R(500, 1100), t + 0.2 + i * 0.07, 0.06, 'sine', 0.06, R(1200, 1800)); },
    sizzle(t) { noise(t, 0.9, 5200, 0.3, 0.6, 2400, 'highpass'); tone(140, t, 0.3, 'sine', 0.3, 50); for (let i = 0; i < 6; i++) noise(t + 0.1 + i * 0.09, 0.03, R(2500, 5000), 0.12, 2); },
    poof(t) { noise(t, 0.3, 700, 0.26, 0.6, 200); tone(900, t, 0.45, 'sine', 0.16, 180); },
    dash(t) { noise(t, 0.16, 1200, 0.18, 0.8, 3200); },
    pop(t) { tone(R(650, 760), t, 0.09, 'sine', 0.3, 300); },
    coin(t) { tone(988, t, 0.07, 'square', 0.09); tone(1319, t + 0.07, 0.18, 'square', 0.09); tone(2637, t + 0.07, 0.2, 'sine', 0.05); },
    ding(t) { tone(1175, t, 0.3, 'triangle', 0.24); tone(2350, t, 0.25, 'sine', 0.08); },
    steal(t) { tone(500, t, 0.08, 'square', 0.1, 900); tone(900, t + 0.07, 0.1, 'square', 0.1, 500); },
    boom(t) { noise(t, 0.6, 500, 0.5, 0.6, 80); tone(110, t, 0.45, 'sine', 0.42, 40); noise(t, 0.12, 2400, 0.2, 0.8); },
    buzz(t) { tone(140, t, 0.32, 'sawtooth', 0.15); tone(147, t, 0.32, 'sawtooth', 0.11); },
    thud(t) { tone(120, t, 0.14, 'sine', 0.36, 60); noise(t, 0.07, 500, 0.14); },
    bonk(t) { tone(300, t, 0.12, 'triangle', 0.3, 120); tone(600, t + 0.05, 0.2, 'sine', 0.2, 200); },
    tick(t) { tone(660, t, 0.14, 'triangle', 0.32); tone(1320, t, 0.1, 'sine', 0.1); },
    tock(t) { tone(880, t, 0.06, 'square', 0.07); noise(t, 0.02, 3000, 0.08, 2); },
    go(t) { tone(990, t, 0.45, 'triangle', 0.34); tone(1320, t, 0.45, 'triangle', 0.2); tone(1980, t, 0.4, 'sine', 0.1); noise(t, 0.25, 6000, 0.08, 0.5); },
    start(t) { [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.2, 'triangle', 0.26)); noise(t + 0.25, 0.5, 5000, 0.1, 0.5); },
    win(t) { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.1, 0.24, 'triangle', 0.28)); tone(1047, t + 0.45, 0.55, 'triangle', 0.24); tone(1568, t + 0.45, 0.5, 'sine', 0.1); },
    fanfare(t) { [392, 392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { tone(f, t + i * 0.13, 0.22, 'square', 0.09); tone(f * 1.5, t + i * 0.13, 0.2, 'triangle', 0.07); }); noise(t + 1.0, 0.9, 7000, 0.14, 0.5, undefined, 'highpass'); },
    // --- the room around the game ---
    whoosh(t) { noise(t, 0.45, 400, 0.3, 0.9, 2600, 'bandpass', 0.2); },
    whoosh2(t) { noise(t, 0.4, 2600, 0.22, 0.9, 500, 'bandpass', 0.05); },
    startup(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.06, 0.3, 'triangle', 0.2)); tone(98, t, 0.6, 'sine', 0.4, 55); noise(t + 0.3, 0.9, 6000, 0.12, 0.5, undefined, 'highpass'); claps(t + 0.4, 1.6, 50, 0.07); },
    card(t) { tone(440, t, 0.1, 'sine', 0.24, 880); [1568, 2093, 2637].forEach((f, i) => tone(f, t + 0.08 + i * 0.05, 0.16, 'sine', 0.08)); },
    applause(t) { claps(t, 2.6, 130, 0.09); noise(t, 2.6, 2200, 0.06, 0.4, undefined, 'bandpass', 0.3); },
    cheer(t) { noise(t, 1.5, 800, 0.2, 1.6, 1250, 'bandpass', 0.35); noise(t, 1.5, 2500, 0.08, 1.2, 3000, 'bandpass', 0.35); for (let i = 0; i < 5; i++) tone(R(520, 760), t + R(0, 0.5), R(0.5, 0.9), 'sine', 0.035, R(900, 1200)); },
    ooh(t) { noise(t, 0.8, 520, 0.16, 3, 340, 'bandpass', 0.15); tone(300, t, 0.7, 'sine', 0.05, 230); tone(380, t, 0.7, 'sine', 0.04, 290); },
    whistle(t) { const g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); g.gain.value = 1; l.frequency.value = 34; lg.gain.value = 0.5; l.connect(lg); lg.connect(g.gain); g.connect(bus); l.start(t); l.stop(t + 0.7); tone(2850, t, 0.55, 'sine', 0.14, undefined, g); tone(2990, t, 0.55, 'sine', 0.1, undefined, g); },
    drumroll(t) { for (let i = 0; i < 26; i++) noise(t + i * 0.033, 0.05, 260, 0.16 + i * 0.006, 1.2); noise(t + 0.9, 1.2, 6500, 0.16, 0.5, undefined, 'highpass'); tone(90, t + 0.9, 0.4, 'sine', 0.4, 50); },
    firework(t) { tone(R(500, 800), t, 0.35, 'sine', 0.05, R(1600, 2400)); noise(t + 0.36, 0.6, 300, 0.32, 0.6, 70); for (let i = 0; i < 16; i++) noise(t + 0.4 + Math.random() * 0.7, 0.02, R(3000, 7000), 0.07, 2); },
    tally(t) { tone(1319, t, 0.07, 'triangle', 0.16); tone(1760, t + 0.04, 0.08, 'sine', 0.08); },
    bell(t) { [0, 0.16].forEach((d) => { tone(1568, t + d, 0.5, 'sine', 0.2); tone(3136, t + d, 0.3, 'sine', 0.08); tone(4700, t + d, 0.15, 'sine', 0.04); }); },
    gong(t) { tone(110, t, 2.2, 'sine', 0.36, 104); tone(164, t, 1.8, 'sine', 0.16); tone(277, t, 1.4, 'sine', 0.1); noise(t, 1.2, 900, 0.08, 0.6, 300); },
    boing(t) { const o = tone(180, t, 0.5, 'sine', 0.28, 420); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 22; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.55); },
    slide(t) { tone(400, t, 0.4, 'sine', 0.18, 1400); },
    // --- new game styles ---
    stretch(t) { tone(R(180, 220), t, 0.12, 'sawtooth', 0.04, 300); noise(t, 0.1, 1400, 0.04, 4); },
    twang(t) { tone(R(240, 300), t, 0.3, 'triangle', 0.26, 110); noise(t, 0.09, 2000, 0.16, 0.9, 5000); },
    hit(t) { tone(R(700, 900), t, 0.1, 'square', 0.12, 300); noise(t, 0.08, 1500, 0.24, 0.8); tone(1760, t + 0.03, 0.2, 'sine', 0.1); },
    clank(t) { tone(R(1100, 1300), t, 0.18, 'triangle', 0.16); tone(R(2300, 2600), t, 0.12, 'square', 0.05); noise(t, 0.04, 3000, 0.12, 2); },
    balloon(t) { noise(t, 0.09, 1200, 0.4, 0.5, 300); tone(500, t, 0.05, 'square', 0.1, 150); },
    stumble(t) { for (let i = 0; i < 4; i++) { noise(t + i * 0.06, 0.05, R(600, 1400), 0.18, 1.5); tone(R(200, 320), t + i * 0.06, 0.06, 'triangle', 0.12); } },
    clack(t) { tone(R(820, 980), t, 0.06, 'triangle', 0.22); noise(t, 0.03, 2600, 0.14, 2); },
    sweep(t) { noise(t, 0.5, 3000, 0.07, 0.7, 1200, 'bandpass', 0.1); },
    step(t) { noise(t, 0.035, R(500, 800), 0.07, 1.4); },
  };

  // --- quiet background sound for each place (waves, crickets, wind, a crowd). Not music. ---
  let amb = null, wantAmb = '', ambTimer = 0;
  function loop(type, f, q, v, lfoHz, lfoDepth, onFreq) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = NB; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
    l.frequency.value = lfoHz; lg.gain.value = onFreq ? lfoDepth : v * lfoDepth;
    l.connect(lg); lg.connect(onFreq ? fl.frequency : g.gain);
    s.connect(fl); fl.connect(g); g.connect(amb.out); s.start(); l.start();
    amb.nodes.push(s, l);
  }
  function ambience(name) {
    wantAmb = name || '';
    if (!ac) return;
    if (amb && amb.name === wantAmb) return;
    if (amb) { const old = amb; old.out.gain.setTargetAtTime(0, ac.currentTime, 0.2); setTimeout(() => { old.nodes.forEach((n) => { try { n.stop(); } catch {} }); old.out.disconnect(); }, 900); }
    clearInterval(ambTimer);
    amb = null;
    if (!wantAmb) return;
    amb = { name: wantAmb, out: ac.createGain(), nodes: [] };
    amb.out.gain.value = 0; amb.out.gain.setTargetAtTime(1, ac.currentTime, 0.5); amb.out.connect(master);
    if (wantAmb === 'sea') { loop('lowpass', 700, 0.5, 0.05, 0.13, 0.7); loop('bandpass', 2400, 0.7, 0.012, 0.09, 0.9); }
    else if (wantAmb === 'wind') { loop('bandpass', 420, 1.2, 0.07, 0.11, 180, true); loop('bandpass', 900, 2, 0.02, 0.07, 400, true); }
    else if (wantAmb === 'crowd') { loop('bandpass', 850, 0.6, 0.045, 0.2, 0.35); loop('bandpass', 300, 0.8, 0.03, 0.31, 0.4); }
    else if (wantAmb === 'rumble') { loop('lowpass', 130, 0.7, 0.2, 0.3, 0.4); ambTimer = setInterval(() => { if (ac.state === 'running') { P = 1; tone(R(120, 260), ac.currentTime, 0.12, 'sine', 0.05, R(300, 500)); } }, 700); }
    else if (wantAmb === 'night') {
      loop('bandpass', 500, 0.8, 0.012, 0.1, 150, true);
      ambTimer = setInterval(() => { if (ac.state !== 'running') return; P = 1; const t = ac.currentTime, f = R(4200, 4900); for (let i = 0; i < 3; i++) tone(f, t + i * 0.055, 0.03, 'sine', 0.012); }, 640);
    }
  }

  const last = {};
  window.Sfx = {
    unlock, ambience,
    // o.rate changes the pitch (used to make a run of the same sound climb)
    play(name, o) {
      if (!ac || ac.state !== 'running' || !S[name]) return;
      const now = ac.currentTime;
      if (last[name] && now - last[name] < 0.045) return; // same sound twice at once is just louder
      last[name] = now;
      P = (o && o.rate) || 1;
      S[name](now);
      P = 1;
    },
  };
})();
