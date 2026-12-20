// Races, timing, memory and reaction games.
import { THREE, RoundedBoxGeometry, G, m, mat } from './world.js';
import { V, rnd, pick, base, reset, rows, walk, fenceRect, bump, seek, nearest, tap, solid, scenery, glow, starGeo } from './kit.js';

const slab = (stage, w, d, color, z = 0, x = 0) => { const o = solid(new RoundedBoxGeometry(w, 0.8, d, 3, 0.18), color, -0.4); o.position.x = x; o.position.z = z; stage.add(o); return o; };
function finishOrder(g, players, key) { // finished players first, then the rest by how far they got
  const rest = players.filter((p) => !p.place).sort((a, b) => key(a) - key(b));
  g.ranking = players.filter((p) => p.place).sort((a, b) => a.place - b.place).concat(rest).map((p) => p.id);
  g.done = true;
}

// ---------------------------------------------------------------- Paddle Panic
const paddle = {
  id: 'paddle', name: 'Paddle Panic', btn: 'Paddle', pad: false,
  how: 'A boat race. Tap the big button as fast as you can to paddle. First across the line wins.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, L = 24, gap = 1.3, Y = world.SEA_Y + 0.5;
    const g = base(ctx, { cam: { pos: [0, 20 + n * 0.9, 20 + n * 1.1], look: [0, -3, 0.5] } }), anim = scenery(stage, world, 11);
    for (let i = 0; i <= n; i++) for (let k = 0; k <= 8; k++) stage.add(m('sphere', k % 2 ? '#FFFFFF' : '#FF8A5B', [0.13, 0.13, 0.13], [-L / 2 + (k / 8) * L, world.SEA_Y + 0.05, (i - n / 2) * gap]));
    [-1, 1].forEach((s) => { stage.add(m('cyl', '#6B4A8C', [0.14, 5, 0.14], [L / 2, world.SEA_Y + 2.5, s * (n * gap / 2 + 0.5)])); });
    for (let k = 0; k < Math.ceil(n * gap + 1); k++) stage.add(m('box', k % 2 ? '#2B2140' : '#FFFFFF', [0.12, 0.6, 1], [L / 2, world.SEA_Y + 4.6, -n * gap / 2 - 0.5 + k + 0.5]));
    let placed = 0, capT = -1;
    players.forEach((p, i) => {
      reset(p, -L / 2, (i - (n - 1) / 2) * gap, Math.PI / 2);
      p.pos.y = Y; p.v = 0; p.place = 0; p.rate = rnd(4.6, 7.4); p.ai.t = 0;
      const boat = new THREE.Group();
      boat.add(solid(new RoundedBoxGeometry(0.95, 0.42, 1.9, 3, 0.2), '#B9824F', -0.12));
      boat.add(m('box', p.ch.color, [1.0, 0.12, 1.95], [0, 0.05, 0]));
      g.attach(p, boat);
    });
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const p of players) { p.pos.y = Y + Math.sin(g.t * 3 + p.pos.z) * 0.06; p.ground = true; }
      if (!playing) return;
      g.time += dt;
      g.info = capT >= 0 ? Math.ceil(capT) + ' s left' : placed + ' finished';
      for (const p of players) {
        if (p.place) continue;
        if (p.bot) { p.input.a = 0; if ((p.ai.t -= dt) <= 0) { p.ai.t = (1 / p.rate) * rnd(0.7, 1.3); tap(p); } }
        if (p.input.a && !p.prevA) { p.v = Math.min(6, p.v + 0.44); sfx('dash'); fx.burst(V(p.pos.x - 0.9, world.SEA_Y + 0.1, p.pos.z), '#FFFFFF', 3, { speed: 1.6, up: 2.5, size: 0.12, life: 0.4 }); }
        p.prevA = p.input.a;
        p.v -= p.v * 1.5 * dt;
        p.pos.x += p.v * dt;
        p.vel.set(p.v * 0.4, 0, 0);
        if (p.pos.x >= L / 2) { p.place = ++placed; p.mood = 'cheer'; sfx(placed === 1 ? 'win' : 'coin'); if (capT < 0) capT = 9; }
      }
      if (capT >= 0) capT -= dt;
      if (placed === n || (capT >= 0 && capT <= 0) || g.time > 40) finishOrder(g, players, (p) => -p.pos.x);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Sneaky Steps
const sneaky = {
  id: 'sneaky', name: 'Sneaky Steps', btn: '',
  how: 'Run to the far end while the lamp is green. When it turns red, freeze. Move on red and you go back to the start.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, W = Math.max(7, n * 1.15), Z0 = 9;
    const g = base(ctx, { cam: { pos: [0, 15 + n * 0.3, 19 + n * 0.3], look: [0, -1, -1] } }), anim = scenery(stage, world, 10);
    slab(stage, W + 2, 23, '#F7E6B5', -0.5);
    [[Z0 - 0.9, '#FFFFFF'], [-Z0, '#FF5A5F']].forEach(([z, c]) => { const l = m('box', c, [W + 2, 0.02, 0.25], [0, 0.012, z]); l.castShadow = false; stage.add(l); });
    stage.add(m('cyl', '#6B4A8C', [0.3, 5, 0.3], [0, 2, -12.2]));
    const lamp = new THREE.Mesh(G.sphere, new THREE.MeshStandardMaterial({ color: '#2FA866', emissive: '#2FA866', emissiveIntensity: 1 }));
    lamp.scale.setScalar(1.3); lamp.position.set(0, 5.2, -12.2); stage.add(lamp);
    stage.add(m('cone', '#6B4A8C', [1.5, 0.8, 1.5], [0, 6.7, -12.2]));
    let state = 'green', st = 1.8, placed = 0, capT = -1;
    const COL = { green: '#2FA866', amber: '#F6A21E', red: '#E8474C' };
    players.forEach((p, i) => { reset(p, (i - (n - 1) / 2) * (W / n), Z0, Math.PI); p.place = 0; p.late = false; });
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      lamp.material.color.set(COL[state]); lamp.material.emissive.set(COL[state]);
      lamp.scale.setScalar(1.3 + (state === 'red' ? 0.25 : 0) + Math.sin(g.t * 6) * 0.04);
      if (!playing) return;
      g.time += dt; st -= dt;
      if (st <= 0) {
        if (state === 'green') { state = 'amber'; st = 0.45; players.forEach((p) => (p.late = Math.random() < 0.1)); }
        else if (state === 'amber') { state = 'red'; st = rnd(1.2, 2.4); g.redT = 0; sfx('tick'); }
        else { state = 'green'; st = rnd(1.0, 2.5); sfx('go'); }
      }
      g.call = state === 'red' ? { text: 'FREEZE!', color: COL.red } : state === 'amber' ? { text: 'Careful...', color: COL.amber } : { text: 'GO!', color: COL.green };
      if (state === 'red') g.redT += dt;
      g.info = capT >= 0 ? Math.ceil(capT) + ' s left' : placed + ' home';
      for (const p of players) {
        if (p.place) continue;
        if (p.bot) {
          const go = state === 'green' ? true : state === 'amber' ? (p.late || 0.45 - st < p.ai.r * 0.4) : p.late && g.redT < 0.12;
          p.input.y = go ? 1 : 0; p.input.x = go ? Math.sin(g.t * 0.7 + p.ai.r * 20) * 0.2 : 0;
        }
        walk(p, dt, { grip: 5, max: 3.3 });
        fenceRect(p, W / 2 + 0.6, Z0 + 1);
        if (state === 'red' && g.redT > 0.22 && Math.hypot(p.vel.x, p.vel.z) > 0.9) {
          fx.burst(V(p.pos.x, 0.9, p.pos.z), ['#E8474C', '#FFFFFF'], 12, { speed: 4, up: 4 }); sfx('buzz');
          p.pos.z = Z0; p.vel.set(0, 0, 0); p.stun = 0.9;
          fx.ring(V(p.pos.x, 0.05, Z0), '#E8474C', 2, 0.5);
        }
        if (p.pos.z < -Z0) { p.place = ++placed; p.mood = 'cheer'; p.yawT = 0; p.vel.set(0, 0, 0); sfx(placed === 1 ? 'win' : 'coin'); if (capT < 0) capT = 15; }
      }
      bump(players.filter((p) => !p.place));
      if (capT >= 0) capT -= dt;
      if (placed === n || (capT >= 0 && capT <= 0) || g.time > 60) { g.call = null; finishOrder(g, players, (p) => p.pos.z); }
    };
    return g;
  },
};

// ---------------------------------------------------------------- Stepping Stones
const stones = {
  id: 'stones', name: 'Stepping Stones', btn: 'Jump',
  how: 'Cross the water by jumping from stone to stone. Stones sink if you stand on them too long. Fall in and you start again.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, W = Math.max(8, n * 1.1), ZB = 8;
    const g = base(ctx, { cam: { pos: [0, 16 + n * 0.3, 18 + n * 0.3], look: [0, -1.5, -0.5] } }), anim = scenery(stage, world, 10);
    slab(stage, W + 3, 3.4, '#8ED16F', ZB + 1.7); slab(stage, W + 3, 3.4, '#FFD36B', -ZB - 1.7);
    const fl = m('box', '#FF5A5F', [W + 3, 0.02, 0.25], [0, 0.012, -ZB - 0.3]); fl.castShadow = false; stage.add(fl);
    const rowsZ = [5.0, 1.8, -1.4, -4.6], list = [], geo = new THREE.CylinderGeometry(0.88, 0.74, 0.5, 20);
    rowsZ.forEach((z, r) => {
      const cnt = Math.max(3, Math.round(W / 2.6));
      for (let k = 0; k < cnt; k++) {
        const x = ((k + 0.5) / cnt - 0.5) * (W + 1) + rnd(-0.3, 0.3) + (r % 2 ? 0.5 : -0.5);
        const mesh = solid(geo, ['#C9D3DE', '#B7C4D1', '#D8DFE6'][(k + r) % 3], -0.25, 0.85); mesh.position.x = x; mesh.position.z = z + rnd(-0.12, 0.12);
        stage.add(mesh); list.push({ x, z: mesh.position.z, r, mesh, load: 0, sunk: 0, y: 0 });
      }
    });
    const floor = (x, z) => {
      if (z > ZB || z < -ZB) return Math.abs(x) < W / 2 + 1.5 ? 0 : null;
      for (const s of list) if (s.y > -0.3 && Math.hypot(s.x - x, s.z - z) < 0.9) return s.y;
      return null;
    };
    let placed = 0, capT = -1;
    const start = (p) => { const x = rnd(-W / 2, W / 2); reset(p, x, ZB + 1.6, Math.PI); };
    players.forEach((p, i) => { reset(p, (i - (n - 1) / 2) * (W / n), ZB + 1.6, Math.PI); p.place = 0; });
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const s of list) {
        if (s.sunk > 0) { if (playing) s.sunk -= dt; s.y += (-2.6 - s.y) * Math.min(1, dt * 5); if (s.sunk <= 0) s.load = 0; }
        else s.y += (0 - s.y) * Math.min(1, dt * 4);
        s.mesh.position.y = -0.25 + s.y + (s.load > 0.45 ? Math.sin(g.t * 40) * 0.03 : 0);
      }
      if (!playing) return;
      g.time += dt;
      g.info = capT >= 0 ? Math.ceil(capT) + ' s left' : placed + ' across';
      for (const s of list) s.on = false;
      for (const p of players) {
        if (p.place) continue;
        if (p.bot) {
          p.input.a = 0;
          const next = rowsZ.find((z) => z < p.pos.z - 0.7);
          let tx = p.pos.x, tz = -ZB - 1.5;
          if (next != null) { const r = rowsZ.indexOf(next), t = nearest(p, list.filter((s) => s.r === r && s.sunk <= 0)); if (t) { tx = t.o.x; tz = t.o.z; } else { tx = p.pos.x; tz = p.pos.z; } }
          const onBank = p.pos.z > ZB;
          if (next == null) tz = -ZB - 1.2;
          const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
          if (onBank && Math.abs(tx - p.pos.x) > 0.6 && !p.ai.run) seek(p, tx, ZB + 1.7, 1, 0.1);
          else {
            p.ai.run = onBank; // line up first, then take a run at it
            seek(p, tx, tz, 1, 0.1);
            if (p.ground && d < 4.05 && d > 2.2 && Math.hypot(p.vel.x, p.vel.z) > 4.3) tap(p);
          }
        }
        walk(p, dt, { jump: true, floor });
        if (p.ground && p.pos.z < ZB && p.pos.z > -ZB) { const s = list.find((q) => q.y > -0.3 && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 0.9); if (s) { s.on = true; s.load += dt; if (s.load > 0.95 && s.sunk <= 0) { s.sunk = 2; sfx('drop'); } } }
        if (p.pos.y < world.SEA_Y) {
          fx.burst(V(p.pos.x, world.SEA_Y + 0.1, p.pos.z), ['#FFFFFF', '#BFF3F1'], 14, { speed: 3, up: 6, size: 0.18 }); sfx('splash');
          start(p); p.stun = 0.5;
        }
        if (p.pos.z < -ZB - 0.4 && p.ground) { p.place = ++placed; p.mood = 'cheer'; p.yawT = 0; p.vel.set(0, 0, 0); sfx(placed === 1 ? 'win' : 'coin'); if (capT < 0) capT = 15; }
      }
      for (const s of list) if (!s.on && s.sunk <= 0) s.load = Math.max(0, s.load - dt * 0.6);
      bump(players.filter((p) => !p.place));
      if (capT >= 0) capT -= dt;
      if (placed === n || (capT >= 0 && capT <= 0) || g.time > 60) finishOrder(g, players, (p) => p.pos.z);
    };
    const end = g.dispose;
    g.dispose = () => { geo.dispose(); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Copy Cat
const DIR = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }, DCOL = { U: '#3FA9F5', D: '#F58B2A', L: '#9461E0', R: '#2FA866' };
const copycat = {
  id: 'copycat', name: 'Copy Cat', btn: '',
  how: 'Watch the arrows on the TV, then flick your thumb pad in the same order. One wrong flick and you are out.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length;
    const per = rows(players, 1.6, 1.2), W = per * 1.6 + 2;
    const g = base(ctx, { cam: { pos: [0, 8.5 + n * 0.2, 13 + n * 0.45], look: [0, 0.6, 0] }, score: true }), anim = scenery(stage, world, 9);
    slab(stage, W, 7, '#FFE7BA', 0.2);
    players.forEach((p) => { const d = solid(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 24), p.ch.color, 0.03); d.castShadow = false; d.position.x = p.pos.x; d.position.z = p.pos.z; stage.add(d); p.home = { x: p.pos.x, z: p.pos.z }; });
    let round = 0, phase = 'gap', pt = 1, seq = [], shown = -1, done = false;
    function newRound() {
      round++; seq = Array.from({ length: round + 2 }, () => pick(['U', 'D', 'L', 'R'])); shown = -1; phase = 'show'; pt = 0.7;
      players.forEach((p) => { p.si = 0; p.neutral = true; p.ai.t = rnd(0.5, 0.9); });
    }
    function enter(p, d) {
      if (d === seq[p.si]) {
        p.si++; p.vy = 4.2; p.ground = false; p.yawT = Math.atan2(DIR[d][0], DIR[d][1]);
        p.pos.x = p.home.x + DIR[d][0] * 0.3; p.pos.z = p.home.z + DIR[d][1] * 0.3;
        sfx('ding'); fx.ring(V(p.home.x, 0.06, p.home.z), '#5CC47C', 1.6, 0.35);
        if (p.si === seq.length) { g.add(p, 1); p.mood = 'cheer'; }
      } else { sfx('buzz'); g.kill(p, 'buzz'); }
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const p of players) { // little hops back to the home spot
        if (!p.alive) continue;
        p.vy -= 22 * dt; p.pos.y = Math.max(0, p.pos.y + p.vy * dt); if (p.pos.y === 0) { p.vy = 0; p.ground = true; }
        p.pos.x += (p.home.x - p.pos.x) * Math.min(1, dt * 5); p.pos.z += (p.home.z - p.pos.z) * Math.min(1, dt * 5);
      }
      if (!playing || done) return;
      g.time += dt; pt -= dt;
      g.info = 'Round ' + Math.max(1, round);
      const st = Math.max(0.42, 0.82 - round * 0.06);
      if (phase === 'gap') { g.call = { text: 'Watch closely...', color: '#56627A' }; if (pt <= 0) { players.forEach((p) => { if (p.alive) { p.mood = ''; p.yawT = 0; } }); newRound(); } }
      else if (phase === 'show') {
        if (pt <= 0) { shown++; if (shown >= seq.length) { phase = 'input'; pt = seq.length * 1.3 + 2.5; sfx('go'); } else { pt = st + 0.2; sfx('tick'); } }
        g.call = phase === 'show' ? (shown >= 0 && pt > 0.2 ? { arrow: seq[shown], color: DCOL[seq[shown]] } : { text: ' ', color: '#56627A' }) : null;
      } else if (phase === 'input') {
        g.call = { text: 'YOUR TURN!  ' + Math.ceil(pt), color: '#FF5A5F' };
        for (const p of players) {
          if (!p.alive || p.si >= seq.length) continue;
          if (p.bot) { if ((p.ai.t -= dt) <= 0) { p.ai.t = rnd(0.35, 0.7); enter(p, Math.random() < 0.94 - round * 0.025 ? seq[p.si] : pick(['U', 'D', 'L', 'R'])); } continue; }
          const mag = Math.hypot(p.input.x, p.input.y);
          if (mag < 0.3) p.neutral = true;
          else if (mag > 0.6 && p.neutral) { p.neutral = false; enter(p, Math.abs(p.input.x) > Math.abs(p.input.y) ? (p.input.x > 0 ? 'R' : 'L') : (p.input.y > 0 ? 'U' : 'D')); }
        }
        const al = g.alive();
        if (pt <= 0 || al.every((p) => p.si >= seq.length)) {
          for (const p of al) if (p.si < seq.length) g.kill(p, 'buzz');
          phase = 'gap'; pt = 1.4;
          const left = g.alive().length;
          if (left <= (n > 1 ? 1 : 0) || round >= 8) { done = true; g.call = null; g.endT = 1.2; }
        }
      }
    };
    const upd = g.update;
    g.update = (dt, playing) => { upd(dt, playing); if (done && playing && (g.endT -= dt) <= 0 && !g.done) { g.ranking = g.alive().map((p) => p.id).concat(g.out.slice().reverse()); g.done = true; } };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => (p.home = null)); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Quick Draw
const quick = {
  id: 'quick', name: 'Quick Draw', btn: 'Press', pad: false,
  how: 'Wait for the big lamp to turn GOLD, then hit the button. Fastest thumb scores most. Press too early, or on blue, and you score nothing.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length;
    const per = rows(players, 1.6, 1.2), W = per * 1.6 + 2;
    const g = base(ctx, { cam: { pos: [0, 8.5 + n * 0.2, 13 + n * 0.45], look: [0, 1.2, 0] }, score: true }), anim = scenery(stage, world, 9);
    slab(stage, W, 7, '#DDEBFF', 0.2);
    stage.add(m('cyl', '#6B4A8C', [0.3, 3.4, 0.3], [0, 1.7, -3.4]));
    const lamp = new THREE.Mesh(G.sphere, new THREE.MeshStandardMaterial({ color: '#8A93A6', emissive: '#8A93A6', emissiveIntensity: 0.2 }));
    lamp.position.set(0, 4.4, -3.4); stage.add(lamp);
    const COL = { wait: '#8A93A6', decoy: '#3FA9F5', go: '#FFC83D', show: '#8A93A6' }, PTS = [5, 3, 2];
    let round = 0, phase = 'show', pt = 1.2, order = 0, decoyAt = -1, first = '';
    function begin() {
      round++; phase = 'wait'; pt = rnd(1.8, 4.6); order = 0; first = '';
      decoyAt = Math.random() < 0.45 ? rnd(0.9, pt - 0.5) : -1;
      players.forEach((p) => { p.early = false; p.pressed = false; p.mood = ''; p.ai.t = Math.random() < 0.05 ? rnd(0.3, 1.5) : -1; p.ai.n = Math.random() < 0.08; });
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      const c = COL[phase];
      lamp.material.color.set(c); lamp.material.emissive.set(c); lamp.material.emissiveIntensity = phase === 'go' ? 1.6 : phase === 'decoy' ? 0.9 : 0.2;
      lamp.scale.setScalar((phase === 'go' ? 1.5 : 1.05) + Math.sin(g.t * 5) * 0.03);
      for (const p of players) { p.vy -= 22 * dt; p.pos.y = Math.max(0, p.pos.y + p.vy * dt); if (p.pos.y === 0) { p.vy = 0; p.ground = true; } }
      if (!playing || g.done) return;
      g.time += dt; pt -= dt;
      g.info = `Round ${Math.max(1, round)} of 5`;
      if (phase === 'show') { if (pt <= 0) { if (round >= 5) return void g.byScore(); begin(); } }
      else if (phase === 'wait' || phase === 'decoy') {
        g.call = phase === 'decoy' ? { text: 'NOT YET!', color: COL.decoy } : { text: 'Wait for it...', color: '#56627A' };
        if (phase === 'wait' && decoyAt > 0 && pt <= decoyAt) { phase = 'decoy'; decoyAt = -1; g.dT = 0.55; sfx('tick'); }
        else if (phase === 'decoy' && (g.dT -= dt) <= 0) phase = 'wait';
        if (pt <= 0) { phase = 'go'; pt = 1.6; sfx('go'); players.forEach((p) => (p.ai.t = rnd(0.2, 0.55))); }
      } else if (phase === 'go') {
        g.call = { text: 'NOW!', color: COL.go };
        if (pt <= 0 || players.every((p) => p.pressed || p.early)) { phase = 'show'; pt = 1.7; g.call = first ? { text: 'Fastest: ' + first, color: '#2FA866' } : { text: 'Nobody pressed!', color: '#56627A' }; }
      }
      if (phase === 'show') return;
      for (const p of players) {
        if (p.bot) { p.input.a = 0; if (phase === 'decoy' && p.ai.n) { p.ai.n = false; p.ai.t = 0.25; } if (p.ai.t > 0 && (p.ai.t -= dt) <= 0 && !p.pressed && !p.early) tap(p); }
        const press = p.input.a && !p.prevA;
        p.prevA = p.input.a;
        if (!press || p.pressed || p.early) continue;
        if (phase === 'go') {
          p.pressed = true; g.add(p, PTS[order] || 1); if (!order) first = p.name; order++;
          p.vy = 6; p.ground = false; p.mood = order === 1 ? 'cheer' : '';
          sfx(order === 1 ? 'win' : 'coin'); fx.burst(V(p.pos.x, 1.6, p.pos.z), [p.ch.color, '#FFD84A'], order === 1 ? 14 : 6, { speed: 3, up: 4, size: 0.13 });
        } else { p.early = true; p.mood = 'sad'; sfx('buzz'); fx.ring(V(p.pos.x, 0.06, p.pos.z), '#E8474C', 1.8, 0.5); }
      }
    };
    return g;
  },
};

// ---------------------------------------------------------------- Sky Shot
const sky = {
  id: 'sky', name: 'Sky Shot', btn: 'Launch', pad: false,
  how: 'A ball slides up and down your pole. Press when it is right at the top. The higher it is, the higher you fly. Three launches.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, H = 3.4;
    const per = rows(players, 1.9, 1.2), W = per * 1.9 + 2;
    const g = base(ctx, { cam: { pos: [0, 8 + n * 0.15, 19 + n * 0.5], look: [0, 4.4, 0] }, score: true }), anim = scenery(stage, world, 10);
    slab(stage, W, 7, '#E9DDF7', 0.2);
    players.forEach((p) => {
      p.gx = p.pos.x + 0.72;
      stage.add(m('cyl', '#6B4A8C', [0.06, H, 0.06], [p.gx, H / 2, p.pos.z]));
      const top = new THREE.Mesh(starGeo(), glow('#FFC83D', 0.6)); top.scale.setScalar(0.2); top.position.set(p.gx, H + 0.25, p.pos.z); stage.add(top);
      p.ball = new THREE.Mesh(G.sphere, glow(p.ch.color, 0.5)); p.ball.scale.setScalar(0.17); stage.add(p.ball);
      p.home = { x: p.pos.x, z: p.pos.z };
    });
    let round = 0, phase = 'rest', pt = 1;
    const tri = (x) => { const f = x % 2; return f < 1 ? f : 2 - f; };
    function begin() {
      round++; phase = 'aim'; pt = 6.5;
      players.forEach((p) => { p.locked = -1; p.ph = rnd(0, 2); p.sp = (1.0 + round * 0.4) * rnd(0.9, 1.1); p.fly = -1; p.mood = ''; p.ai.t = rnd(0.5, 2.5); p.ai.n = rnd(0.7, 0.97); });
    }
    function lock(p) {
      p.locked = tri(p.ph); p.fly = 0;
      const pts = Math.round(p.locked * 100); g.add(p, pts);
      sfx(pts >= 90 ? 'win' : 'dash'); fx.burst(V(p.pos.x, 0.3, p.pos.z), ['#FFFFFF', p.ch.color], 10, { speed: 3, up: 2, size: 0.16 });
      if (pts >= 90) p.mood = 'cheer';
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const p of players) {
        if (p.locked < 0 && phase === 'aim' && playing) p.ph += dt * p.sp;
        p.ball.position.set(p.gx, 0.2 + (p.locked >= 0 ? p.locked : tri(p.ph || 0)) * (H - 0.2), p.pos.z);
        if (p.fly >= 0) { p.fly += dt; const k = Math.min(1, p.fly / 2); p.pos.y = Math.sin(k * Math.PI) * p.locked * 9.5; p.ground = k >= 1; if (k < 1 && Math.random() < 0.5) fx.burst(V(p.pos.x, p.pos.y, p.pos.z), '#FFFFFF', 1, { speed: 0.6, up: 0, size: 0.14, life: 0.35, gravity: 2 }); }
      }
      if (!playing || g.done) return;
      g.time += dt; pt -= dt;
      g.info = `Launch ${Math.max(1, round)} of 3`;
      if (phase === 'rest') { g.call = null; if (pt <= 0) { if (round >= 3) return void g.byScore(); begin(); } }
      else {
        g.call = { text: 'Press at the top!  ' + Math.ceil(pt), color: '#9461E0' };
        for (const p of players) {
          if (p.bot) { p.input.a = 0; p.ai.t -= dt; if (p.locked < 0 && p.ai.t <= 0 && tri(p.ph) > p.ai.n) tap(p); }
          const press = p.input.a && !p.prevA;
          p.prevA = p.input.a;
          if (p.locked < 0 && (press || pt <= 0)) lock(p);
        }
        if (players.every((p) => p.locked >= 0 && p.fly >= 2)) { phase = 'rest'; pt = 0.9; }
      }
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.ball = null; p.home = null; }); end(); };
    return g;
  },
};

export default [paddle, sneaky, stones, copycat, quick, sky];
