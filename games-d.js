// Games with their own way of playing on the phone: a slingshot, hold and let go, and a swipe.
import { THREE, G, m, mat, glowMat, mergeGeometries, PALETTE } from './world.js';
import { V, rnd, pick, base, reset, starGeo } from './kit.js';
import { disc, ringFlat, rbox } from './env.js';
import * as Sets from './sets.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function finishOrder(g, players, key) { // finished players first, then the rest by how far they got
  const rest = players.filter((p) => !p.place).sort((a, b) => key(a) - key(b));
  g.ranking = players.filter((p) => p.place).sort((a, b) => a.place - b.place).concat(rest).map((p) => p.id);
  g.done = true;
}

// ---------------------------------------------------------------- Sling Fair
// The phone is a slingshot. Each player has a ring on the back wall of the booth that shows where the shot will land.
const sling = {
  id: 'sling', name: 'Sling Fair', mode: 'sling', btn: '', pad: false,
  how: 'Your phone is a slingshot. Pull back, watch your ring on the TV to aim, then let go. Hit targets, balloons and gold stars. Leave the storm clouds alone.',
  create(ctx) {
    const { stage, players, sfx, fx } = ctx, n = players.length;
    const W = 13 + n * 0.5, H = 6.2, ZW = -5.5, Y0 = 1.5, ROWS = [2.3, 4.0, 5.7];
    const set = Sets.sling(ctx, W, ZW, H), g = base(ctx, { cam: { pos: [0, 8.2, 16.5 + n * 0.3], look: [0, 2.9, -3] }, score: true, set }), anim = set.run;
    const gap = Math.min(1.6, (W - 1) / n);
    players.forEach((p, i) => {
      reset(p, (i - (n - 1) / 2) * gap, 3.5 + (i % 2) * 1.2, Math.PI);
      p.ret = new THREE.Group();
      p.ret.add(new THREE.Mesh(new THREE.RingGeometry(0.32, 0.43, 28), glowMat(p.ch.color, 1.3)), new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), glowMat('#FFFFFF', 1.3)));
      p.ret.visible = false; p.rx = p.pos.x; p.ry = 3; stage.add(p.ret);
      p.ai = { t: rnd(0.6, 2), hold: 0, x: 0, y: 0, tx: 0, ty: 0 };
    });
    ROWS.forEach((y) => stage.add(put(rbox(W + 1.6, 0.14, 0.42, mat('#B98A5C', 0.8), 0.05), 0, y - 0.95, ZW + 0.05)));

    // ----- things to hit -----
    const targets = [], splats = [], shots = [];
    const face = (o) => { o.rotation.x = Math.PI / 2; return o; };
    function bullseye() {
      const o = new THREE.Group();
      [[0.6, '#FFFFFF', 0], [0.47, '#E8474C', 0.02], [0.32, '#FFFFFF', 0.04], [0.16, '#E8474C', 0.06]].forEach(([r, c, z]) => o.add(face(m('cyl', mat(c, 0.6), [r, 0.07, r], [0, 0, z]))));
      o.add(m('cyl', '#8A6A4A', [0.05, 0.9, 0.05], [0, -0.75, -0.05]));
      return { o, kind: 'eye', r: 0.6, pts: 10 };
    }
    function balloon() {
      const o = new THREE.Group(), c = pick(PALETTE.slice(0, 10));
      o.add(m('sphere', mat(c, 0.25), [0.48, 0.58, 0.48]), m('cone', c, [0.09, 0.12, 0.09], [0, -0.62, 0]), m('cyl', '#FFFFFF', [0.012, 0.9, 0.012], [0, -1.1, 0]));
      return { o, kind: 'balloon', r: 0.55, pts: 15, color: c };
    }
    function star() {
      const o = new THREE.Group(), s = new THREE.Mesh(starGeo(), glowMat('#FFC83D', 0.9)); s.scale.setScalar(0.42); o.add(s);
      return { o, kind: 'star', r: 0.45, pts: 30 };
    }
    function cloud() {
      const o = new THREE.Group(), c = mat('#5A5470', 0.9);
      [[0, 0, 0.5], [-0.42, -0.08, 0.36], [0.42, -0.06, 0.4], [0.1, 0.24, 0.36]].forEach(([x, y, s]) => o.add(m('sphere', c, [s, s * 0.8, s * 0.7], [x, y, 0])));
      const bolt = new THREE.Shape(); [[0.1, 0], [-0.14, -0.34], [0.02, -0.34], [-0.1, -0.7], [0.2, -0.24], [0.04, -0.24]].forEach(([x, y], i) => bolt[i ? 'lineTo' : 'moveTo'](x, y));
      const b = new THREE.Mesh(new THREE.ShapeGeometry(bolt), glowMat('#FFE23A', 1.2)); b.position.set(0, -0.22, 0.3); o.add(b);
      return { o, kind: 'cloud', r: 0.62, pts: -20 };
    }
    function spawn() {
      const k = Math.random(), t = k < 0.5 ? bullseye() : k < 0.74 ? balloon() : k < 0.9 ? cloud() : star();
      const dir = Math.random() < 0.5 ? 1 : -1, sp = 1 + g.time * 0.03;
      if (t.kind === 'balloon') { t.x = rnd(-W / 2 + 1, W / 2 - 1); t.y = Y0 - 1.6; t.vx = 0; t.vy = rnd(1.1, 1.7) * sp; }
      else { t.x = -dir * (W / 2 + 1); t.y = pick(ROWS) + (t.kind === 'star' ? 0.3 : 0); t.vx = dir * (t.kind === 'star' ? rnd(3.2, 4.4) : rnd(1.3, 2.4)) * sp; t.vy = 0; }
      t.y0 = t.y; t.ph = rnd(0, 6); t.dead = -1; t.age = 0;
      t.o.position.set(t.x, t.y, ZW + 0.42); stage.add(t.o); targets.push(t);
    }
    function drop(t) { t.o.removeFromParent(); targets.splice(targets.indexOf(t), 1); }

    function fire(p) {
      let s = shots.find((q) => !q.on);
      if (!s) { s = { mesh: new THREE.Mesh(G.sphere, mat('#FFFFFF', 0.35)) }; s.mesh.scale.setScalar(0.19); s.mesh.castShadow = true; stage.add(s.mesh); shots.push(s); }
      s.mesh.material = mat(p.ch.color, 0.35);
      Object.assign(s, { on: true, p, t: 0, x0: p.pos.x, y0: 1.0, z0: p.pos.z - 0.4, x1: p.rx, y1: p.ry });
      s.mesh.visible = true; sfx('twang');
    }
    function land(s) {
      s.on = false; s.mesh.visible = false;
      let hit = null, best = 9;
      for (const t of targets) { if (t.dead >= 0) continue; const d = Math.hypot(t.x - s.x1, t.y - s.y1) - t.r; if (d < 0.2 && d < best) { best = d; hit = t; } }
      const at = V(s.x1, s.y1, ZW + 0.7), c = s.p.ch.color;
      if (!hit) {
        sfx('thud');
        const sp = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14), mat(c, 0.5)); sp.position.set(s.x1, s.y1, ZW - 0.17 + splats.length * 0.0005); sp.scale.set(rnd(0.8, 1.2), rnd(0.8, 1.2), 1);
        stage.add(sp); splats.push({ o: sp, t: 3 });
        fx.burst(at, c, 6, { speed: 1.6, up: 1, size: 0.12, life: 0.4 });
        return;
      }
      hit.dead = 0;
      g.add(s.p, hit.pts);
      if (hit.kind === 'cloud') { sfx('buzz'); fx.burst(at, ['#5A5470', '#FFE23A'], 14, { speed: 3, up: 2, size: 0.2 }); s.p.mood = 'sad'; s.p.moodT = 0.9; }
      else {
        sfx(hit.kind === 'balloon' ? 'balloon' : hit.kind === 'star' ? 'coin' : 'hit');
        fx.burst(at, hit.kind === 'star' ? ['#FFC83D', '#FFFFFF'] : hit.kind === 'balloon' ? [hit.color, '#FFFFFF'] : ['#FFFFFF', '#E8474C', c], hit.kind === 'star' ? 22 : 14, { speed: 3.6, up: 3, size: 0.18, glow: hit.kind === 'star' });
        if (hit.kind === 'star') { s.p.mood = 'cheer'; s.p.moodT = 1; ctx.cheer(0.6); }
      }
    }

    let spawnT = 0.2;
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      // targets drift along the shelves, balloons float up
      for (const t of targets.slice()) {
        t.age += dt;
        if (t.dead >= 0) { t.dead += dt; t.o.scale.setScalar(Math.max(0.01, 1 - t.dead * 6)); if (t.dead > 0.17) drop(t); continue; }
        t.x += t.vx * dt; t.y += t.vy * dt;
        if (t.kind === 'balloon') t.x += Math.sin(g.t * 1.6 + t.ph) * 0.5 * dt;
        if (t.kind === 'star') { t.y = t.y0 + Math.sin(g.t * 3 + t.ph) * 0.5; t.o.rotation.z = g.t * 3; }
        if (t.kind === 'cloud') t.o.position.z = ZW + 0.5;
        t.o.position.x = t.x; t.o.position.y = t.y; t.o.scale.setScalar(Math.min(1, t.age * 5));
        if (Math.abs(t.x) > W / 2 + 1.2 || t.y > H + Y0 + 1.6) drop(t);
      }
      for (const s of splats.slice()) { s.t -= dt; if (s.t < 0.5) s.o.scale.multiplyScalar(1 - dt * 5); if (s.t <= 0) { s.o.removeFromParent(); s.o.geometry.dispose(); splats.splice(splats.indexOf(s), 1); } }
      for (const s of shots) {
        if (!s.on) continue;
        s.t += dt / 0.42; const k = Math.min(1, s.t);
        s.mesh.position.set(s.x0 + (s.x1 - s.x0) * k, s.y0 + (s.y1 - s.y0) * k + Math.sin(k * Math.PI) * 1.3, s.z0 + (ZW + 0.5 - s.z0) * k);
        if (k >= 1) land(s);
      }
      for (const p of players) { if (p.moodT > 0 && (p.moodT -= dt) <= 0) p.mood = ''; }
      if (!playing || g.done) { for (const p of players) p.ret.visible = false; return; }
      g.time += dt;
      if ((spawnT -= dt) <= 0 && targets.length < Math.min(13, 5 + n * 0.7)) { spawn(); spawnT = rnd(0.25, 0.6); }
      for (const p of players) {
        if (p.bot) bot(p, dt);
        const a = p.input.a ? 1 : 0, pull = Math.hypot(p.input.x, p.input.y);
        if (a) {
          if (!p.prevA) sfx('stretch');
          const tx = clamp(-p.input.x * (W / 2) * 1.15, -W / 2, W / 2), ty = Y0 + clamp(-p.input.y, 0, 1) * H * 1.05, k = Math.min(1, dt * 18);
          p.rx += (tx - p.rx) * k; p.ry += (ty - p.ry) * k;
        } else if (p.prevA && pull > 0.12) fire(p);
        p.prevA = a;
        p.ret.visible = !!a; p.ret.position.set(p.rx, p.ry, ZW + 0.8 + p.idx * 0.004); p.ret.rotation.z = g.t * 2;
        p.yawT = Math.atan2(p.rx - p.pos.x, ZW - p.pos.z);
      }
      g.clock(45);
    };
    // a bot picks something worth points, pulls back for a moment and lets go a little off
    function bot(p, dt) {
      const ai = p.ai;
      if (ai.hold > 0) {
        ai.hold -= dt; p.input.a = 1;
        const tg = ai.tg && targets.includes(ai.tg) ? ai.tg : null;
        if (tg) { ai.tx = tg.x + tg.vx * 0.5 + ai.ex; ai.ty = tg.y + tg.vy * 0.5 + ai.ey; }
        const wx = -ai.tx / ((W / 2) * 1.15), wy = -(ai.ty - Y0) / (H * 1.05), k = Math.min(1, dt * 6);
        p.input.x += (clamp(wx, -1, 1) - p.input.x) * k; p.input.y += (clamp(wy, -1, 0) - p.input.y) * k;
        if (ai.hold <= 0) { p.input.a = 0; ai.t = rnd(0.5, 1.5); }
      } else {
        p.input.a = 0;
        if ((ai.t -= dt) <= 0) {
          const good = targets.filter((t) => t.kind !== 'cloud' && t.dead < 0 && Math.abs(t.x) < W / 2 - 0.5);
          if (!good.length) { ai.t = 0.3; return; }
          ai.tg = pick(good); ai.ex = rnd(-0.75, 0.75); ai.ey = rnd(-0.6, 0.6); ai.hold = rnd(0.55, 1.0); ai.tx = ai.tg.x; ai.ty = ai.tg.y;
        }
      }
    }
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.ret = null; p.moodT = 0; }); end(); };
    return g;
  },
};
function put(o, x, y, z) { o.position.set(x, y, z); return o; }

// ---------------------------------------------------------------- Hurdle Hop
// Everyone runs by themselves. Hold the screen to crouch, let go to jump; a longer hold is a higher jump.
const hurdles = {
  id: 'hurdles', name: 'Hurdle Hop', mode: 'hold', btn: 'Hold, then let go to jump', pad: false,
  how: 'You run by yourself. Hold your screen to crouch and let go to jump. A longer hold is a higher jump, and the tall red hurdles need one. Crouching slows you down.',
  create(ctx) {
    const { stage, players, sfx, fx, world } = ctx, n = players.length;
    const gap = 1.05, hz = (n * gap) / 2 + 0.35, L = 150, X0 = -L / 2 + 4, XF = L / 2, LOW = 0.55, TALL = 1.1, FULL = 0.6;
    const camAt = (x) => ({ pos: [x - 1, 8.5 + n * 0.55, 9.5 + n * 0.75], look: [x + 2.2, 0.4, 0] });
    const set = Sets.hurdles(ctx, L, hz), g = base(ctx, { cam: camAt(X0), set }), anim = set.run;
    g.keepCam = true;
    // lanes
    const chalk = mat('#FFFFFF', 0.9);
    for (let i = 0; i <= n; i++) stage.add(m('box', chalk, [L + 12, 0.012, 0.06], [0, 0.02, (i - n / 2) * gap]));
    stage.add(m('box', chalk, [0.16, 0.012, n * gap], [X0 + 0.6, 0.02, 0]));
    for (let k = 0; k < 14; k++) for (let j = 0; j < 2; j++) stage.add(m('box', mat((k + j) % 2 ? '#2B2140' : '#FFFFFF', 0.8), [0.4, 0.012, (n * gap) / 14], [XF + j * 0.4, 0.022, -hz + 0.35 + (k + 0.5) * ((n * gap) / 14)]));
    // the same hurdles in every lane
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const geo = (h) => mergeGeometries([box(0.09, h, 0.09, 0, h / 2, -0.4), box(0.09, h, 0.09, 0, h / 2, 0.4), box(0.11, 0.2, 0.98, 0, h - 0.1, 0), box(0.5, 0.06, 0.09, 0.12, 0.03, -0.4), box(0.5, 0.06, 0.09, 0.12, 0.03, 0.4)]);
    const gLow = geo(LOW), gTall = geo(TALL), mLow = mat('#FFE27A', 0.6), mTall = mat('#E8474C', 0.6);
    const hs = [];
    for (let x = X0 + 15, last = false; x < XF - 11; x += rnd(9, 13)) { const tall = !last && Math.random() < 0.4 && hs.length > 0; hs.push({ x, h: tall ? TALL : LOW, tall }); last = tall; }
    players.forEach((p, i) => {
      reset(p, X0, (i - (n - 1) / 2) * gap, Math.PI / 2);
      p.v = 0; p.hold = 0; p.stum = 0; p.next = 0; p.place = 0; p.fy = 0;
      p.bars = hs.map((h) => { const o = new THREE.Mesh(h.tall ? gTall : gLow, h.tall ? mTall : mLow); o.position.set(h.x, 0, p.pos.z); o.castShadow = true; stage.add(o); return o; });
      p.fall = [];
      p.ai = { c: 0, off: 0, k: -1 };
    });
    let placed = 0, endT = -1, focus = X0;
    const squash = (p, c) => p.ch.root.scale.set(1 + 0.16 * c, 1 - 0.32 * c, 1 + 0.16 * c);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const p of players) { // knocked hurdles tip over
        for (const f of p.fall) if (f.rotation.z > -1.5) f.rotation.z = Math.max(-1.5, f.rotation.z - dt * 9);
      }
      if (playing && !g.done) {
        g.time += dt;
        for (const p of players) {
          const hd = hs[p.next];
          if (p.bot && !p.place) botRun(p, hd);
          const a = !p.place && p.input.a ? 1 : 0;
          if (p.ground) {
            if (a) p.hold = Math.min(FULL, p.hold + dt);
            else if (p.hold > 0) { const c = Math.max(0.2, p.hold / FULL); p.vy = 5 + 4.6 * c; p.ground = false; p.hold = 0; if (!p.bot || n < 7) sfx('jump', { rate: 0.9 + c * 0.3 }); }
          }
          p.prevA = a;
          squash(p, p.ground ? p.hold / FULL : 0);
          if (p.stum > 0 && (p.stum -= dt) <= 0) p.mood = '';
          const prog = clamp((p.pos.x - X0) / L, 0, 1);
          const want = p.place ? 0 : p.stum > 0 ? 2.2 : (7 + 2.2 * prog) * (p.hold > 0 ? 0.8 : 1);
          p.v += (want - p.v) * Math.min(1, dt * (p.place ? 2.2 : 4.5));
          p.pos.x += p.v * dt; p.vel.set(p.v, 0, 0);
          if (!p.ground) { p.vy -= 22 * dt; p.pos.y += p.vy * dt; if (p.pos.y <= 0) { p.pos.y = 0; p.ground = true; fx.burst(V(p.pos.x, 0.05, p.pos.z), '#E9C9A8', 4, { speed: 1.4, up: 0.8, size: 0.14, life: 0.3 }); } }
          if (hd && p.pos.x > hd.x - 0.32) {
            if (p.pos.y < hd.h - 0.14 && p.pos.x < hd.x + 0.32) { // clipped it
              p.fall.push(p.bars[p.next]); p.next++; p.stum = 0.75; p.v = 1.6; p.mood = 'flail'; p.hold = 0;
              sfx('clack'); sfx('stumble'); if (!p.bot) ctx.shake(0.12);
              fx.burst(V(hd.x, hd.h, p.pos.z), ['#FFFFFF', '#FFE27A'], 8, { speed: 2.6, up: 3, size: 0.14 });
            } else if (p.pos.x > hd.x + 0.32) p.next++;
          }
          if (!p.place && p.pos.x >= XF) {
            p.place = ++placed; p.mood = 'cheer'; p.yawT = 0; p.stum = 0;
            sfx(placed === 1 ? 'win' : 'ding'); ctx.cheer(placed === 1 ? 1 : 0.5);
            fx.burst(V(XF, 2.4, p.pos.z), [p.ch.color, '#FFFFFF', '#FFD84A'], placed === 1 ? 30 : 14, { speed: 4.5, up: 5, size: 0.2 });
            if (endT < 0) endT = 9;
          }
        }
        const run = players.filter((p) => !p.place);
        g.info = placed ? `${placed} finished` : Math.max(0, Math.ceil(XF - Math.max(...players.map((p) => p.pos.x)))) + ' m to go';
        if (endT >= 0) endT -= dt;
        if (!run.length || (endT >= 0 && endT <= 0) || g.time > 70) finishOrder(g, players, (p) => -p.pos.x);
      } else for (const p of players) p.vel.set(0, 0, 0);
      // the camera stays with the middle of the pack, a little toward the leader
      const xs = players.filter((p) => !p.place).map((p) => p.pos.x).sort((a, b) => a - b);
      if (xs.length) { const mid = xs[Math.floor(xs.length / 2)], lead = xs[xs.length - 1], want = Math.min(XF - 4, mid * 0.55 + lead * 0.45); focus += (want - focus) * Math.min(1, dt * 3); }
      g.camNow = camAt(focus);
      world.shadow(17, focus + 2, 0);
    };
    function botRun(p, hd) {
      const ai = p.ai;
      if (!hd) { p.input.a = 0; return; }
      if (ai.k !== p.next) { ai.k = p.next; ai.c = hd.tall ? rnd(0.62, 0.9) : rnd(0.22, 0.5); ai.off = Math.random() < 0.13 ? rnd(1.2, 2) : rnd(-0.35, 0.35); }
      const air = (2 * (5 + 4.6 * ai.c)) / 22, take = hd.x - p.v * air * 0.5 + ai.off;
      p.input.a = p.ground && p.stum <= 0 && p.pos.x >= take - p.v * 0.8 * ai.c * FULL && p.hold < ai.c * FULL ? 1 : 0;
    }
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.bars = null; p.fall = null; p.ch.root.scale.setScalar(1); p.place = 0; }); gLow.dispose(); gTall.dispose(); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Snow Slide
// Swipe up to push your sled along the ice and stop on the target. Sleds knock each other about.
const slide = {
  id: 'slide', name: 'Snow Slide', mode: 'flick', btn: '', pad: false,
  how: 'Swipe up on your phone to push your sled over the ice. A faster swipe goes further. Stop as near the middle of the target as you can, and bump the others away. Three rounds.',
  create(ctx) {
    const { stage, players, sfx, fx } = ctx, n = players.length;
    const HW = 4.4 + n * 0.28, Z0 = 7.5, Z1 = -13.5, ZS = 5.6, TZ = -7.6, MAXV = 16, DRAG = 4.6, RS = 0.5;
    const set = Sets.curl(ctx, HW, Z0, Z1), g = base(ctx, { cam: { pos: [0, 13 + n * 0.45, Z0 + 9.5 + n * 0.35], look: [0, 0, -2.6] }, score: true, set }), anim = set.run;
    // the target painted on the ice, and the line to start from
    const tg = new THREE.Group(); tg.position.set(0, 0.014, TZ);
    [[3.5, '#4F8CF0'], [2.4, '#FFFFFF'], [1.3, '#E8474C'], [0.35, '#FFFFFF']].forEach(([r, c], i) => tg.add(disc(r, mat(c, 0.25, { transparent: true, opacity: 0.8 }), 0.002 * (i + 1))));
    stage.add(tg);
    stage.add(m('box', mat('#E8474C', 0.4), [HW * 2 - 1, 0.012, 0.12], [0, 0.02, ZS - 1]));
    const slots = players.map((_, i) => (i - (n - 1) / 2) * Math.min(1.5, (HW * 2 - 1.6) / n));
    players.forEach((p) => {
      p.sled = new THREE.Group();
      p.sled.add(m('cyl', mat(p.ch.color, 0.35), [RS, 0.16, RS], [0, 0.08, 0]), put(new THREE.Mesh(new THREE.TorusGeometry(RS - 0.03, 0.06, 8, 28).rotateX(Math.PI / 2), mat('#FFFFFF', 0.4)), 0, 0.15, 0));
      p.sled.children.forEach((c) => (c.castShadow = true));
      stage.add(p.sled); p.sv = { x: 0, z: 0 }; p.fy = 0;
    });
    players.forEach((p, i) => { reset(p, slots[i], ZS, Math.PI); p.pos.y = 0.16; p.went = true; });
    let round = 0, phase = 'rest', pt = 0.8;
    function line() {
      round++; phase = 'aim'; pt = 7;
      const order = players.slice().sort(() => Math.random() - 0.5);
      order.forEach((p, i) => { reset(p, slots[i], ZS, Math.PI); p.pos.y = 0.16; p.sv.x = p.sv.z = 0; p.went = false; p.ai = { t: rnd(0.5, 4.5) }; });
      sfx('whoosh');
    }
    function push(p, x, y) {
      const pw = clamp(Math.hypot(x, y), 0.12, 1), a = Math.atan2(x, Math.max(0.05, y));
      p.sv.x = Math.sin(a) * pw * MAXV; p.sv.z = -Math.cos(a) * pw * MAXV; p.went = true;
      sfx('slide', { rate: 0.8 + pw * 0.5 });
    }
    function score() {
      phase = 'score'; pt = 3;
      const list = players.map((p) => ({ p, d: Math.hypot(p.pos.x, p.pos.z - TZ) })).sort((a, b) => a.d - b.d);
      list.forEach(({ p, d }, i) => {
        const pts = p.went ? Math.round(100 * clamp(1 - (d - 0.35) / 8.5, 0, 1)) : 0;
        g.add(p, pts);
        if (pts > 0) fx.ring(V(p.pos.x, 0.05, p.pos.z), p.ch.color, 1.6 + pts / 40, 0.9);
        if (i === 0 && pts > 0) { p.mood = 'cheer'; p.yawT = 0; fx.burst(V(p.pos.x, 1.2, p.pos.z), [p.ch.color, '#FFFFFF', '#FFD84A'], 22, { speed: 4, up: 5, size: 0.2 }); }
      });
      sfx(list[0].d < 1.3 ? 'applause' : 'ding'); ctx.cheer(0.7);
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      // sleds slide, slow down, bounce off the snow banks and off each other
      let moving = 0;
      for (const p of players) {
        const sp = Math.hypot(p.sv.x, p.sv.z);
        if (sp > 0) {
          const k = Math.max(0, sp - DRAG * dt) / sp; p.sv.x *= k; p.sv.z *= k;
          p.pos.x += p.sv.x * dt; p.pos.z += p.sv.z * dt;
          if (Math.abs(p.pos.x) > HW - RS - 0.2) { p.pos.x = Math.sign(p.pos.x) * (HW - RS - 0.2); p.sv.x *= -0.55; if (sp > 2) { sfx('thud'); fx.burst(V(p.pos.x, 0.3, p.pos.z), '#FFFFFF', 6, { speed: 2, up: 2, size: 0.16 }); } }
          if (p.pos.z < Z1 + RS + 0.4) { p.pos.z = Z1 + RS + 0.4; p.sv.z *= -0.4; if (sp > 2) { sfx('thud'); fx.burst(V(p.pos.x, 0.3, p.pos.z), '#FFFFFF', 8, { speed: 2.4, up: 2.4, size: 0.18 }); } }
          if (p.pos.z > Z0 - RS - 0.3) { p.pos.z = Z0 - RS - 0.3; p.sv.z *= -0.4; }
          if (sp > 0.25) moving++;
          if (sp > 4 && Math.random() < 0.4) fx.burst(V(p.pos.x, 0.05, p.pos.z), '#FFFFFF', 1, { speed: 0.5, up: 0.4, size: 0.12, life: 0.3, gravity: 1 });
        }
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = players[i], b = players[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
        if (d >= RS * 2 || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, ov = (RS * 2 - d) / 2;
        a.pos.x -= nx * ov; a.pos.z -= nz * ov; b.pos.x += nx * ov; b.pos.z += nz * ov;
        const rel = (b.sv.x - a.sv.x) * nx + (b.sv.z - a.sv.z) * nz;
        if (rel < 0) {
          const imp = rel * 0.95;
          a.sv.x += nx * imp; a.sv.z += nz * imp; b.sv.x -= nx * imp; b.sv.z -= nz * imp;
          if (rel < -1.5) { sfx('clack'); fx.burst(V((a.pos.x + b.pos.x) / 2, 0.4, (a.pos.z + b.pos.z) / 2), '#FFFFFF', 6, { speed: 2.2, up: 2, size: 0.14 }); }
        }
      }
      for (const p of players) { p.sled.position.set(p.pos.x, 0, p.pos.z); p.sled.rotation.y += Math.hypot(p.sv.x, p.sv.z) * dt * 0.6; }
      if (!playing || g.done) return;
      g.time += dt; pt -= dt;
      g.info = `Round ${Math.max(1, round)} of 3`;
      if (phase === 'rest') { g.call = null; if (pt <= 0) { if (round >= 3) return void g.byScore(); line(); } }
      else if (phase === 'aim') {
        g.call = { text: 'Swipe!  ' + Math.max(1, Math.ceil(pt)), color: '#3FA9F5' };
        for (const p of players) {
          if (p.bot) {
            p.input.a = 0;
            if (!p.went && (p.ai.t -= dt) <= 0) {
              const ex = rnd(-1.6, 1.6), ez = TZ + rnd(-1.8, 1.8), dx = ex - p.pos.x, dz = ez - p.pos.z, d = Math.hypot(dx, dz), v = Math.sqrt(2 * DRAG * d) * rnd(0.93, 1.08);
              p.input.x = (dx / d) * (v / MAXV); p.input.y = (-dz / d) * (v / MAXV); p.input.a = 1; p.prevA = 0;
            }
          }
          const a = p.input.a ? 1 : 0;
          if (a && !p.prevA && !p.went && p.input.y > 0.03) push(p, p.input.x, p.input.y);
          p.prevA = a;
        }
        if (pt <= 0 || players.every((p) => p.went)) { phase = 'slide'; pt = 7; }
      } else if (phase === 'slide') {
        g.call = null;
        if (pt < 6.3 && (moving === 0 || pt <= 0)) { for (const p of players) p.sv.x = p.sv.z = 0; score(); }
      } else { // score
        if (pt <= 0) { phase = 'rest'; pt = 0.3; for (const p of players) p.mood = ''; }
      }
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.sled = null; p.sv = null; }); end(); };
    return g;
  },
};

export default [sling, hurdles, slide];
