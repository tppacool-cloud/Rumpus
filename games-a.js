// Last-one-standing games.
import { THREE, RoundedBoxGeometry, PALETTE, G, m, mat } from './world.js';
import { V, rnd, pick, dist, camFor, base, reset, ring, walk, fenceDisc, bump, seek, flee, wander, nearest, tap, solid, ringMesh, glow, shadowDisc } from './kit.js';
import * as Sets from './sets.js';
import { glowMat, matT } from './world.js';

const RED = new THREE.Color('#FF4F5E'), WHITE = new THREE.Color('#FFFFFF');

// ---------------------------------------------------------------- Sumo Island
const sumo = {
  id: 'sumo', name: 'Sumo Island', btn: 'Shove',
  how: 'Shove everyone else into the sea. The island keeps shrinking. Last one on it wins.',
  create(ctx) {
    const { stage, players, world, sfx } = ctx, R0 = 4.6 + players.length * 0.28;
    const set = Sets.sumo(ctx, R0), g = base(ctx, { cam: camFor(R0 + 1), set }), anim = set.run;
    const rings = [];
    let r = R0;
    while (r > 2.7) {
      const ri = Math.max(2.4, r - 1.1), mesh = ringMesh(ri, r, 0.7, rings.length % 2 ? '#E9C58C' : '#F8E6BC');
      stage.add(mesh); rings.push({ ri, mesh, state: 0, t: 0, vy: 0, base: mesh.material.color.clone() }); r = ri;
    }
    stage.add(solid(new THREE.CylinderGeometry(r, r * 0.92, 0.7, 48), '#E8573F', -0.35));
    const mark = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r * 0.5 + 0.14, 48).rotateX(-Math.PI / 2), matT('#FFF4DE', 'speckle', 1, 0.8)); mark.position.y = 0.012; stage.add(mark);
    stage.add(solid(new THREE.CylinderGeometry(R0 * 0.8, R0 * 0.55, 1.2, 40), matT('#B9A59A', 'speckle', 1, 0.9), -1.3));
    stage.add(solid(new THREE.CylinderGeometry(R0 * 0.5, R0 * 0.62, 3.4, 9), new THREE.MeshStandardMaterial({ color: '#8E7F8A', roughness: 0.9, flatShading: true }), -3.4));
    let cur = R0, next = 5, idx = 0;
    ring(players, R0 * 0.62);
    function bot(p, dt) {
      p.input.a = 0;
      const safe = idx > 0 && rings[idx - 1].state === 1 ? rings[idx - 1].ri : cur;
      const c = Math.hypot(p.pos.x, p.pos.z);
      const margin = Math.max(0.6, 1.5 - g.time * 0.03);
      if (c > safe - margin) return void seek(p, 0, 0, 1);
      const t = nearest(p, players, (o) => o.alive);
      if (t && t.d < 4 && Math.hypot(t.o.pos.x, t.o.pos.z) > c - 0.3) { seek(p, t.o.pos.x, t.o.pos.z, 0.9, 0); if (t.d < 1.5 && c < safe - margin - 0.4 && p.dashT <= 0 && Math.random() < 0.06) tap(p); } else wander(p, dt, cur * 0.7);
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const k of rings) {
        if (k.state === 1) { k.mesh.material.color.copy(RED).lerp(WHITE, 0.5 + 0.5 * Math.sin(g.t * 16)); if (playing && (k.t -= dt) <= 0) { k.state = 2; cur = k.ri; sfx('drop'); } }
        else if (k.state === 2) { k.vy -= 14 * dt; k.mesh.position.y += k.vy * dt; if (k.mesh.position.y < -8) { k.state = 3; k.mesh.visible = false; } }
      }
      if (!playing) return;
      g.time += dt;
      if (g.endT < 0 && idx < rings.length && (next -= dt) <= 0) { rings[idx].state = 1; rings[idx].t = 2.2; idx++; next = 5.5; sfx('warn'); }
      for (const p of players) {
        if (!p.alive) continue;
        if (p.bot) bot(p, dt);
        walk(p, dt, { dash: 11.5, cool: 0.9, floor: (x, z) => (Math.hypot(x, z) < cur ? 0 : null) });
        g.sink(p);
      }
      bump(players, null, 0.42, 10.5);
      g.last(dt);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Jump the Beam
const beam = {
  id: 'beam', name: 'Jump the Beam', btn: 'Jump',
  how: 'The beams sweep round and get faster. Jump over them. Get hit and you fly into the sea.',
  create(ctx) {
    const { stage, players, world, sfx } = ctx, R = 4.4 + players.length * 0.2;
    const set = Sets.beam(ctx, R), g = base(ctx, { cam: camFor(R + 1.5), set }), anim = set.run;
    stage.add(solid(new THREE.CylinderGeometry(1.7, 1.9, 0.5, 40), '#59607A', 0.25));
    stage.add(m('cyl', glowMat('#FFE27A', 2), [0.6, 1.2, 0.6], [0, 1.1, 0]));
    stage.add(m('cyl', '#3A4158', [0.8, 0.14, 0.8], [0, 1.75, 0]));
    stage.add(m('cone', '#E8474C', [0.85, 0.7, 0.85], [0, 2.15, 0]));
    const beams = [];
    function addBeam(dir, color, a) {
      const grp = new THREE.Group();
      grp.add(m('box', glowMat(color, 1.7), [0.36, 0.36, R - 1.2], [0, 0.34, (R - 1.2) / 2 + 1.9]));
      grp.add(m('sphere', glowMat('#FFFFFF', 1.5), [0.3, 0.3, 0.3], [0, 0.34, R + 0.75]));
      stage.add(grp); beams.push({ grp, dir, a });
    }
    addBeam(1, '#FF5A5F', 0);
    ring(players, R * 0.65);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      const w = playing ? Math.min(3.5, 1.4 + g.time * 0.05) : 0.5;
      for (const b of beams) { b.a += b.dir * w * dt; b.grp.rotation.y = b.a; }
      if (!playing) return;
      g.time += dt;
      if (beams.length === 1 && g.time > 13) { addBeam(-1, '#4FA8FF', beams[0].a + Math.PI); sfx('warn'); }
      for (const p of players) {
        if (!p.alive) continue;
        const pa = Math.atan2(p.pos.x, p.pos.z);
        if (p.bot) {
          p.input.a = 0;
          if ((p.ai.t -= dt) <= 0) { p.ai.t = rnd(1, 3); const a = pa + rnd(-0.9, 0.9), d = R * rnd(0.5, 0.85); p.ai.x = Math.sin(a) * d; p.ai.z = Math.cos(a) * d; }
          seek(p, p.ai.x, p.ai.z, 0.45, 0.4);
          const rad = Math.max(1, Math.hypot(p.pos.x, p.pos.z));
          for (const b of beams) {
            let da = ((pa - b.a) * b.dir) % (Math.PI * 2);
            if (da < 0) da += Math.PI * 2;
            if (da > Math.PI * 2 - 0.6) continue; // it has just gone past
            const eta = (da - 0.5 / rad) / w;
            if (eta > 0.6) p.ai.n = Math.random() < 0.95 ? 1 : 0;
            if (eta < 0.13 && p.ground && p.ai.n) tap(p);
          }
        }
        walk(p, dt, { jump: true, floor: (x, z, q) => (!q.launched && Math.hypot(x, z) < R ? 0 : null) });
        const c = Math.hypot(p.pos.x, p.pos.z);
        if (c < 2.25 && c > 0.001) { p.pos.x *= 2.25 / c; p.pos.z *= 2.25 / c; }
        if (!p.launched && p.pos.y < 0.5) for (const b of beams) {
          const s = Math.sin(b.a), co = Math.cos(b.a), along = p.pos.x * s + p.pos.z * co, perp = p.pos.x * co - p.pos.z * s;
          if (along > 1.8 && along < R + 0.7 && Math.abs(perp) < 0.42) {
            p.launched = true; p.stun = 2; p.ground = false; p.vy = 7.5; p.mood = 'flail';
            p.vel.set(b.dir * co * 12 + (p.pos.x / c) * 6, 0, -b.dir * s * 12 + (p.pos.z / c) * 6);
            sfx('bump'); ctx.fx.burst(V(p.pos.x, 0.8, p.pos.z), ['#FFFFFF', '#FFD84A'], 10, { speed: 4, up: 4 });
          }
        }
        g.sink(p);
      }
      bump(players);
      g.last(dt);
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => (p.launched = false)); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Hot Potato
const potato = {
  id: 'potato', name: 'Hot Potato', btn: 'Dash', min: 2,
  how: 'Somebody has a bomb. Bump into another player to pass it on. Do not be holding it when it goes off.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, R = 4.6 + players.length * 0.25;
    const set = Sets.potato(ctx, R), g = base(ctx, { cam: camFor(R + 1), set }), anim = set.run;
    let bombs = [], gap = 0.6;
    function deal() {
      const al = g.alive().sort(() => Math.random() - 0.5), cnt = Math.ceil(al.length / 4);
      for (let i = 0; i < cnt && i < al.length; i++) {
        const mesh = new THREE.Group(), body = new THREE.Mesh(m('sphere', '#000').geometry, new THREE.MeshStandardMaterial({ color: '#2B2140', roughness: 0.35 }));
        body.scale.setScalar(0.36); mesh.add(body);
        mesh.add(m('cyl', '#C99A5B', [0.04, 0.2, 0.04], [0, 0.42, 0]));
        const spark = new THREE.Mesh(body.geometry, glow('#FFB02E', 1.5)); spark.scale.setScalar(0.1); spark.position.y = 0.56; mesh.add(spark);
        mesh.position.y = 2.65;
        g.attach(al[i], mesh);
        bombs.push({ holder: al[i], fuse: rnd(5.5, 8.5), total: 8.5, mesh, body, cool: 0.5 });
      }
      sfx('warn');
    }
    const holding = (p) => bombs.find((b) => b.holder === p);
    ring(players, R * 0.6);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      if (!playing) return;
      g.time += dt;
      if (!bombs.length && g.endT < 0 && (gap -= dt) <= 0) deal();
      for (const b of bombs) {
        b.fuse -= dt; b.cool -= dt;
        const k = 1 - b.fuse / b.total, f = 0.5 + 0.5 * Math.sin(g.t * (8 + k * 30));
        b.body.material.color.set('#2B2140').lerp(RED, f * (0.3 + k * 0.7));
        b.mesh.scale.setScalar(1 + f * 0.12 * (0.5 + k));
        if (b.fuse <= 0) {
          fx.burst(V(b.holder.pos.x, 1.2, b.holder.pos.z), ['#FFB02E', '#FF5A5F', '#2B2140'], 26, { speed: 6, up: 7, size: 0.24 });
          b.mesh.removeFromParent(); b.dead = true;
          g.kill(b.holder, 'boom');
        }
      }
      if (bombs.some((b) => b.dead)) { bombs = bombs.filter((b) => !b.dead); if (!bombs.length) gap = 1.5; }
      g.info = bombs.length ? (bombs.length > 1 ? bombs.length + ' bombs' : '1 bomb') : 'Get ready';
      for (const p of players) {
        if (!p.alive) continue;
        const mine = holding(p);
        if (p.bot) {
          p.input.a = 0;
          if (mine) { const t = nearest(p, players, (o) => o.alive && !holding(o)); if (t) { seek(p, t.o.pos.x, t.o.pos.z, 1, 0); if (t.d < 2.4 && p.dashT <= 0 && Math.random() < 0.05) tap(p); } }
          else { const t = nearest(p, bombs.map((b) => b.holder)); if (t && t.d < 4.5) flee(p, t.o.pos.x, t.o.pos.z, R); else wander(p, dt, R); }
        }
        walk(p, dt, { dash: 10, cool: 1.6, max: mine ? 5.9 : 5.3 });
        fenceDisc(p, R - 0.45);
      }
      bump(players, (a, b) => {
        const ba = holding(a), bb = holding(b);
        const give = ba && !bb ? [ba, b] : bb && !ba ? [bb, a] : null;
        if (give && give[0].cool <= 0) { give[0].holder = give[1]; give[1].ch.root.add(give[0].mesh); give[0].cool = 0.6; sfx('steal'); fx.ring(V(give[1].pos.x, 0.05, give[1].pos.z), '#FF5A5F', 2, 0.4); }
      });
      g.last(dt);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Coconut Rain
const rain = {
  id: 'rain', name: 'Coconut Rain', btn: '',
  how: 'Coconuts are falling. A shadow shows where each one lands. Keep out of the shadows.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, R = 4.2 + players.length * 0.22;
    const set = Sets.rain(ctx, R), g = base(ctx, { cam: camFor(R + 1), cap: 50, set }), anim = set.run;
    const drops = [];
    let next = 0.8;
    ring(players, R * 0.6);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (playing || d.t <= 0) d.t -= dt;
        const k = Math.max(0, d.t / d.total);
        d.shadow.scale.setScalar((0.25 + (1 - k) * 0.75) * d.size);
        d.shadow.material.opacity = 0.18 + (1 - k) * 0.4;
        d.nut.position.y = 0.55 + 15 * k;
        d.nut.rotation.x += dt * 5;
        if (d.t <= 0 && !d.hit) {
          d.hit = true; sfx('thud');
          fx.burst(V(d.x, 0.3, d.z), ['#8A5A33', '#FFF4DE'], 8, { speed: 3, up: 3.5, size: 0.15, life: 0.5 });
          fx.ring(V(d.x, 0.05, d.z), '#FFFFFF', 2.2, 0.4);
          for (const p of players) if (p.alive && Math.hypot(p.pos.x - d.x, p.pos.z - d.z) < 0.98 * d.size) g.kill(p, 'bonk');
        }
        if (d.t < -0.5) { stage.remove(d.shadow, d.nut); d.shadow.material.dispose(); drops.splice(i, 1); }
      }
      if (!playing) return;
      g.time += dt;
      if (g.endT < 0 && (next -= dt) <= 0) {
        next = Math.max(0.13, 0.62 - g.time * 0.013) * 25 / (R * R);
        const al = g.alive();
        let x, z;
        if (al.length && Math.random() < 0.55) { const t = pick(al); x = t.pos.x + rnd(-0.7, 0.7); z = t.pos.z + rnd(-0.7, 0.7); }
        else { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * R; x = Math.sin(a) * d; z = Math.cos(a) * d; }
        const size = 1 + Math.min(1.3, g.time * 0.022) * Math.random(), total = Math.max(0.9, 1.3 - g.time * 0.008), shadow = shadowDisc(0.95), nut = m('sphere', '#8A5A33', [0.55 * size, 0.6 * size, 0.55 * size], [x, 15, z]);
        shadow.position.set(x, 0.06, z); stage.add(shadow, nut);
        drops.push({ x, z, t: total, total, shadow, nut, size });
      }
      for (const p of players) {
        if (!p.alive) continue;
        if (p.bot) {
          let worst = null;
          for (const d of drops) if (!d.hit && d.total - d.t > p.ai.r && Math.hypot(p.pos.x - d.x, p.pos.z - d.z) < 0.5 + d.size && (!worst || d.t < worst.t)) worst = d;
          if (worst) flee(p, worst.x, worst.z, R); else wander(p, dt, R, 0.5);
        }
        walk(p, dt);
        fenceDisc(p, R - 0.45);
      }
      bump(players);
      g.last(dt);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Last Pad
const pads = {
  id: 'pads', name: 'Last Pad', btn: 'Dash', min: 2,
  how: 'When the lily pads pop up, get on one. One player per pad, and there are never enough. No pad, you are out.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, R = 4.6 + players.length * 0.25;
    const set = Sets.pads(ctx, R), g = base(ctx, { cam: camFor(R + 1), set }), anim = set.run;
    let phase = 'roam', pt = 2.5, round = 0, list = [];
    const GREEN = new THREE.Color('#5CC47C');
    function spawn() {
      const al = g.alive().length, cnt = al - Math.max(1, Math.floor(al / 4));
      for (let i = 0, tries = 0; i < cnt && tries < 400; tries++) {
        const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * (R - 1.2), x = Math.sin(a) * d, z = Math.cos(a) * d;
        if (list.some((q) => Math.hypot(q.x - x, q.z - z) < 2)) continue;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.75, 0.14, 24), new THREE.MeshStandardMaterial({ color: '#5CC47C', roughness: 0.6 }));
        mesh.position.set(x, 0.1, z); mesh.receiveShadow = true; mesh.scale.setScalar(0.01);
        stage.add(mesh); list.push({ x, z, mesh, owner: null }); i++;
      }
    }
    function claim() {
      for (const q of list) q.owner = null;
      const pairs = [];
      for (const q of list) for (const p of players) if (p.alive) { const d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z); if (d < 0.9) pairs.push([d, q, p]); }
      pairs.sort((a, b) => a[0] - b[0]);
      const taken = new Set();
      for (const [, q, p] of pairs) if (!q.owner && !taken.has(p)) { q.owner = p; taken.add(p); }
      return taken;
    }
    ring(players, R * 0.6);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const q of list) { q.mesh.scale.setScalar(Math.min(1, q.mesh.scale.x + dt * 5)); q.mesh.material.color.copy(q.owner ? new THREE.Color(q.owner.ch.color) : GREEN); }
      if (!playing) return;
      g.time += dt; pt -= dt;
      if (g.endT < 0) {
        if (phase === 'roam') { g.call = { text: 'Wait for it...', color: '#56627A' }; if (pt <= 0) { phase = 'grab'; round++; pt = Math.max(1.7, 3.3 - round * 0.25); spawn(); sfx('go'); } }
        else if (phase === 'grab') {
          g.call = { text: 'GRAB A PAD!  ' + Math.ceil(pt), color: '#2FA866' };
          const safe = claim();
          if (pt <= 0) { for (const p of players) if (p.alive && !safe.has(p)) g.kill(p); phase = 'show'; pt = 1.1; }
        } else if (pt <= 0) { for (const q of list) { stage.remove(q.mesh); q.mesh.material.dispose(); } list = []; phase = 'roam'; pt = rnd(2, 4); }
      } else g.call = null;
      for (const p of players) {
        if (!p.alive) continue;
        if (p.bot) {
          p.input.a = 0;
          if (phase === 'grab') {
            const mine = list.find((q) => q.owner === p);
            const t = mine || nearest(p, list.filter((q) => !q.owner))?.o || nearest(p, list)?.o;
            if (t) { const d = seek(p, t.x, t.z, 1, 0.15); if (!mine && d > 2.5 && p.dashT <= 0 && Math.random() < 0.04) tap(p); }
          } else wander(p, dt, R);
        }
        walk(p, dt, { dash: 10, cool: 1.3 });
        fenceDisc(p, R - 0.45);
      }
      bump(players);
      g.last(dt);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Colour Call
const COLS = [['RED', '#E8474C'], ['YELLOW', '#F6C624'], ['BLUE', '#3FA9F5'], ['GREEN', '#2FA866'], ['PURPLE', '#9461E0']];
const colour = {
  id: 'colour', name: 'Colour Call', btn: 'Jump',
  how: 'A colour is called. Run to a tile of that colour before every other tile drops away.',
  create(ctx) {
    const { stage, players, world, sfx } = ctx, n = players.length;
    const GW = n <= 4 ? 6 : n <= 8 ? 8 : 9, GD = n <= 4 ? 5 : n <= 8 ? 6 : 7, C = 1.6;
    const set = Sets.colour(ctx, GW * C / 2, GD * C / 2), g = base(ctx, { cam: camFor(GW * C * 0.58 + 1), set }), anim = set.run;
    const geo = new RoundedBoxGeometry(C * 0.94, 0.5, C * 0.94, 2, 0.08), tiles = [];
    for (let i = 0; i < GW; i++) for (let j = 0; j < GD; j++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6 }));
      mesh.position.set((i - (GW - 1) / 2) * C, -0.25, (j - (GD - 1) / 2) * C);
      mesh.castShadow = mesh.receiveShadow = true; stage.add(mesh);
      tiles.push({ i, j, mesh, c: 0, y: 0, up: true });
    }
    const at = (x, z) => { const i = Math.round(x / C + (GW - 1) / 2), j = Math.round(z / C + (GD - 1) / 2); return i < 0 || j < 0 || i >= GW || j >= GD ? null : tiles[i * GD + j]; };
    let round = 0, phase = 'show', pt = 0, target = 0, kinds = 4;
    function shuffle() {
      kinds = round >= 4 ? 5 : 4;
      tiles.forEach((t, k) => { t.c = k < kinds * 2 ? k % kinds : Math.floor(Math.random() * kinds); });
      for (let k = tiles.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)), c = tiles[k].c; tiles[k].c = tiles[r].c; tiles[r].c = c; }
      tiles.forEach((t) => t.mesh.material.color.set(COLS[t.c][1]));
      target = Math.floor(Math.random() * kinds);
      round++; pt = Math.max(1.1, 3.6 - round * 0.35);
      players.forEach((p) => { if (p.bot) { p.ai.n = Math.random() < 0.05 + round * 0.025 ? 1 : 0; p.ai.t = p.ai.r + round * 0.05; p.ai.goal = null; } });
    }
    ring(players, Math.min(GW, GD) * C * 0.3);
    shuffle();
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const t of tiles) {
        const want = t.up ? 0 : -7;
        t.y += (want - t.y) * Math.min(1, dt * (t.up ? 9 : 6));
        t.mesh.position.y = -0.25 + t.y;
      }
      if (!playing) return;
      g.time += dt; pt -= dt;
      g.info = 'Round ' + round;
      if (g.endT < 0) {
        if (phase === 'show') {
          g.call = { text: COLS[target][0] + '  ' + Math.max(1, Math.ceil(pt)), color: COLS[target][1] };
          if (pt <= 0) { phase = 'drop'; pt = 1.7; tiles.forEach((t) => (t.up = t.c === target)); sfx('drop'); }
        } else if (phase === 'drop') { g.call = { text: COLS[target][0], color: COLS[target][1] }; if (pt <= 0) { phase = 'back'; pt = 0.9; shuffle(); pt = 0.9; tiles.forEach((t) => (t.up = true)); g.call = null; } }
        else if (pt <= 0) { phase = 'show'; pt = Math.max(1.1, 3.6 - round * 0.35); sfx('warn'); }
      } else g.call = null;
      for (const p of players) {
        if (!p.alive) continue;
        if (p.bot) {
          p.input.a = 0;
          if (phase === 'show' && (p.ai.t -= dt) <= 0) {
            if (!p.ai.goal) { const want = p.ai.n ? (target + 1) % kinds : target; p.ai.goal = nearest(p, tiles.filter((t) => t.c === want).map((t) => ({ x: t.mesh.position.x, z: t.mesh.position.z })))?.o; }
            if (p.ai.goal) seek(p, p.ai.goal.x + (p.ai.r - 0.35) * 0.8, p.ai.goal.z, 1, 0.2);
          } else if (phase !== 'show') p.input.x = p.input.y = 0;
        }
        walk(p, dt, { jump: true, floor: (x, z) => { const t = at(x, z); return t && t.y > -0.4 ? 0 : null; } });
        g.sink(p);
      }
      bump(players);
      g.last(dt);
    };
    const end = g.dispose;
    g.dispose = () => { geo.dispose(); tiles.forEach((t) => t.mesh.material.dispose()); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Thin Ice
const ice = {
  id: 'ice', name: 'Thin Ice', btn: 'Jump',
  how: 'The ice cracks behind you and falls away. Keep moving, jump the holes, and outlast everyone.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, S = n <= 4 ? 9 : n <= 8 ? 11 : 13, C = 1.35;
    const set = Sets.ice(ctx, S * C / 2), g = base(ctx, { cam: camFor(S * C * 0.56 + 1), set }), anim = set.run;
    const geo = new RoundedBoxGeometry(C * 0.95, 0.45, C * 0.95, 2, 0.07), tiles = [], CRACK = new THREE.Color('#6FA8D6');
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      const base0 = new THREE.Color((i + j) % 2 ? '#E4F5FF' : '#CBE9FB');
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: base0, roughness: 0.25 }));
      mesh.position.set((i - (S - 1) / 2) * C, -0.225, (j - (S - 1) / 2) * C);
      mesh.castShadow = mesh.receiveShadow = true; stage.add(mesh);
      tiles.push({ i, j, mesh, base0, state: 0, t: 0, vy: 0 });
    }
    const T = (i, j) => (i < 0 || j < 0 || i >= S || j >= S ? null : tiles[i * S + j]);
    const at = (x, z) => T(Math.round(x / C + (S - 1) / 2), Math.round(z / C + (S - 1) / 2));
    const ok = (t) => !!t && t.state < 2;
    ring(players, S * C * 0.33);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    function bot(p, dt) {
      p.input.a = 0;
      if ((p.ai.t -= dt) > 0 && ok(at(p.pos.x + p.input.x * 0.9, p.pos.z - p.input.y * 0.9))) return;
      p.ai.t = 0.22;
      const cur = at(p.pos.x, p.pos.z), ci = Math.round(p.pos.x / C + (S - 1) / 2), cj = Math.round(p.pos.z / C + (S - 1) / 2);
      let best = null, bs = -1e9;
      for (const [a, b] of DIRS) for (const step of [1, 2]) {
        const t = T(ci + a * step, cj + b * step);
        if (!t || t.state !== 0) continue;
        if (step === 2 && ok(T(ci + a, cj + b)) && T(ci + a, cj + b).state === 0) continue;
        let s = Math.random() * 0.8 - step * 0.8;
        for (const o of players) if (o !== p && o.alive && Math.hypot(o.pos.x - t.mesh.position.x, o.pos.z - t.mesh.position.z) < 1.5) s -= 1.5;
        for (const [c, d] of DIRS) { const q = T(t.i + c, t.j + d); if (q && q.state === 0) s += 0.6; }
        if (s > bs) { bs = s; best = { a, b, step }; }
      }
      if (!best) return void (cur ? 0 : 0);
      const l = Math.hypot(best.a, best.b);
      p.input.x = best.a / l; p.input.y = -best.b / l;
      if (best.step === 2 && p.ground) tap(p);
    }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const t of tiles) {
        if (t.state === 1) {
          if (playing) t.t -= dt;
          t.mesh.material.color.copy(t.base0).lerp(CRACK, 1 - Math.max(0, t.t));
          t.mesh.rotation.z = Math.sin(g.t * 45 + t.i) * 0.03;
          if (t.t <= 0) { t.state = 2; sfx('drop'); }
        } else if (t.state === 2) {
          t.vy -= 20 * dt; t.mesh.position.y += t.vy * dt; t.mesh.rotation.x += dt * 2;
          if (t.mesh.position.y < world.SEA_Y) { t.state = 3; t.mesh.visible = false; fx.ring(V(t.mesh.position.x, world.SEA_Y + 0.05, t.mesh.position.z), '#EFFFFD', 2, 0.6); }
        }
      }
      if (!playing) return;
      g.time += dt;
      for (const p of players) {
        if (!p.alive) continue;
        if (p.bot) bot(p, dt);
        walk(p, dt, { jump: true, floor: (x, z) => (ok(at(x, z)) ? 0 : null) });
        if (p.ground && g.time > 0.4) { const t = at(p.pos.x, p.pos.z); if (t && t.state === 0) { t.state = 1; t.t = 1.0; } }
        g.sink(p);
      }
      bump(players);
      g.last(dt);
    };
    const end = g.dispose;
    g.dispose = () => { geo.dispose(); tiles.forEach((t) => t.mesh.material.dispose()); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Wobble Deck
const wobble = {
  id: 'wobble', name: 'Wobble Deck', btn: 'Jump',
  how: 'The deck tips toward wherever the crowd stands, and it gets wilder. Stay on. Last one aboard wins.',
  create(ctx) {
    const { stage, players, world } = ctx, R = 4.4 + players.length * 0.22;
    const set = Sets.wobble(ctx, R), g = base(ctx, { cam: camFor(R + 1.5), set }), anim = set.run, d = set.deck;
    let tx = 0, tz = 0, vx = 0, vz = 0;
    ring(players, R * 0.5);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      if (playing) {
        g.time += dt;
        let mx = 0, mz = 0, c = 0;
        for (const p of players) if (p.alive && p.ground) { mx += p.pos.x; mz += p.pos.z; c++; }
        if (c) { mx /= c * R; mz /= c * R; }
        const k = 0.35 + g.time * 0.02, amp = Math.min(0.44, 0.07 + g.time * 0.011), w = g.time * (0.6 + g.time * 0.008);
        const gx = Math.max(-0.55, Math.min(0.55, mx * k + Math.cos(w) * amp)), gz = Math.max(-0.55, Math.min(0.55, mz * k + Math.sin(w * 1.3) * amp));
        vx += (gx - tx) * 16 * dt - vx * 4 * dt; vz += (gz - tz) * 16 * dt - vz * 4 * dt;
        if ((g.jolt = (g.jolt || 3) - dt) <= 0) { g.jolt = rnd(2.2, 4); const a = rnd(0, 6.28), f = 0.6 + g.time * 0.05; vx += Math.cos(a) * f; vz += Math.sin(a) * f; ctx.sfx('thud'); }
        tx += vx * dt; tz += vz * dt;
        for (const p of players) {
          if (!p.alive) continue;
          if (p.bot) {
            p.input.a = 0;
            const l = Math.hypot(tx, tz);
            if ((p.ai.t -= dt) > 0) { /* bots react a beat late */ } else if (l > 0.03) seek(p, (-tx / l) * R * 0.45 + (p.ai.r - 0.35) * 3, (-tz / l) * R * 0.45 + (p.ai.x || 0) * 0.3, 1, 0.5), (p.ai.t = 0.25); else wander(p, dt, R * 0.6, 0.5);
          }
          walk(p, dt, { jump: true, grip: 5, push: p.ground ? [tx * (34 + g.time * 0.9), tz * (34 + g.time * 0.9)] : null, floor: (x, z) => (Math.hypot(x, z) < R ? -(tx * x + tz * z) : null) });
          g.sink(p);
        }
        bump(players);
        g.last(dt);
      }
      d.rotation.z = -tx; d.rotation.x = tz;
    };
    return g;
  },
};

export default [sumo, beam, potato, rain, pads, colour, ice, wobble];
