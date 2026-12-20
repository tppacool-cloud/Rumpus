// Score games and the team game.
import { THREE, RoundedBoxGeometry, PALETTE, G, m, mat } from './world.js';
import { V, rnd, pick, camFor, base, reset, ring, walk, fenceDisc, fenceRect, bump, seek, flee, wander, nearest, tap, solid, deck, scenery, starGeo, glow, shadowDisc } from './kit.js';

// ---------------------------------------------------------------- Star Catch
const star = {
  id: 'star', name: 'Star Catch', btn: 'Dash',
  how: 'Stars fall from the sky. Grab as many as you can. Big gold ones count for three. Spiky bombs cost you two.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, R = 4.6 + n * 0.25;
    const g = base(ctx, { cam: camFor(R + 1), score: true }), anim = scenery(stage, world, R);
    deck(stage, R, { fence: true, top: '#2E3A6B', side: '#4F6BEA', rings: [[R * 0.7, '#35447C'], [R * 0.4, '#3D4E8E']] });
    const items = [], sm = glow('#FFD84A', 0.5), gm = glow('#FFF3B0', 1.1), bm = mat('#3A2D52', 0.4);
    let next = 0.3;
    function spawn() {
      const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * (R - 0.8), x = Math.sin(a) * d, z = Math.cos(a) * d, r = Math.random();
      const kind = r < 0.12 ? 1 : r < 0.27 ? 2 : 0;
      let mesh;
      if (kind === 2) { mesh = new THREE.Group(); mesh.add(new THREE.Mesh(G.sphere, bm)); for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(G.cone, glow('#FF5A5F', 0.4)); c.scale.set(0.3, 0.7, 0.3); const h = new THREE.Group(); h.rotation.set(rnd(0, 6), rnd(0, 6), 0); c.position.y = 1; h.add(c); mesh.add(h); } mesh.scale.setScalar(0.34); }
      else { mesh = new THREE.Mesh(starGeo(), kind ? gm : sm); mesh.scale.setScalar(kind ? 0.62 : 0.4); mesh.castShadow = true; }
      mesh.position.set(x, 13, z);
      const sh = shadowDisc(0.5); sh.position.set(x, 0.06, z);
      stage.add(mesh, sh); items.push({ x, z, kind, mesh, sh, life: 5.5 });
    }
    ring(players, R * 0.6);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.mesh.rotation.y += dt * 3;
        if (it.mesh.position.y > 0.6) it.mesh.position.y = Math.max(0.6, it.mesh.position.y - 9 * dt);
        else if (playing) { it.life -= dt; it.mesh.visible = it.life > 1.2 || Math.sin(g.t * 24) > 0; it.mesh.position.y = 0.6 + Math.sin(g.t * 3 + i) * 0.08; }
        let gone = it.life <= 0;
        if (playing && it.mesh.position.y < 1.4) for (const p of players) {
          if (gone || p.stun > 0 || Math.hypot(p.pos.x - it.x, p.pos.z - it.z) > 0.85) continue;
          gone = true;
          if (it.kind === 2) { g.add(p, -2); p.stun = 1; sfx('boom'); fx.burst(V(it.x, 0.8, it.z), ['#FF5A5F', '#3A2D52'], 14, { speed: 5, up: 5 }); }
          else { g.add(p, it.kind ? 3 : 1); sfx('coin'); fx.burst(V(it.x, 0.9, it.z), ['#FFD84A', '#FFFFFF'], it.kind ? 14 : 7, { speed: 3, up: 4, size: 0.13, life: 0.5 }); }
        }
        if (gone) { stage.remove(it.mesh, it.sh); it.sh.material.dispose(); items.splice(i, 1); }
      }
      if (!playing) return;
      g.time += dt;
      if (g.clock(40) > 0 && (next -= dt) <= 0) { next = 1 / (0.6 + n * 0.24); spawn(); }
      for (const p of players) {
        if (p.bot) {
          p.input.a = 0;
          let best = null, bs = 1e9;
          for (const it of items) { if (it.kind === 2) continue; const d = Math.hypot(it.x - p.pos.x, it.z - p.pos.z) / (it.kind ? 2 : 1) + (it.mesh.position.y > 3 ? 2 : 0); if (d < bs) { bs = d; best = it; } }
          if (best) { seek(p, best.x, best.z, 1, 0.1); if (bs > 3 && p.dashT <= 0 && Math.random() < 0.02) tap(p); } else wander(p, dt, R);
        }
        walk(p, dt, { dash: 10, cool: 1.5 });
        fenceDisc(p, R - 0.45);
      }
      bump(players);
    };
    return g;
  },
};

// ---------------------------------------------------------------- Paint Dash
const paint = {
  id: 'paint', name: 'Paint Dash', btn: 'Dash',
  how: 'Every tile you walk on turns your colour. Paint over the others. Grab a bucket for a big splash. Most tiles wins.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length;
    const GW = n <= 4 ? 8 : n <= 8 ? 10 : 12, GD = n <= 4 ? 6 : n <= 8 ? 8 : 9, C = 1.3, HW = (GW * C) / 2, HD = (GD * C) / 2;
    const g = base(ctx, { cam: camFor(HW + 1.2), score: true }), anim = scenery(stage, world, HW);
    stage.add(solid(new RoundedBoxGeometry(GW * C + 0.6, 0.6, GD * C + 0.6, 3, 0.15), '#6B4A8C', -0.52));
    const geo = new RoundedBoxGeometry(C * 0.93, 0.3, C * 0.93, 2, 0.06), tiles = [], BLANK = new THREE.Color('#F4EFE3');
    for (let i = 0; i < GW; i++) for (let j = 0; j < GD; j++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: BLANK, roughness: 0.55 }));
      mesh.position.set((i + 0.5) * C - HW, -0.15, (j + 0.5) * C - HD); mesh.receiveShadow = true; stage.add(mesh);
      tiles.push({ i, j, mesh, owner: null, pop: 0 });
    }
    const T = (i, j) => (i < 0 || j < 0 || i >= GW || j >= GD ? null : tiles[i * GD + j]);
    function paintTile(t, p) {
      if (!t || t.owner === p) return;
      if (t.owner) g.add(t.owner, -1);
      t.owner = p; g.add(p, 1); t.pop = 1; t.mesh.material.color.set(p.ch.color);
    }
    let bucket = null, nextB = 4;
    players.forEach((p, i) => { const a = (i / n) * Math.PI * 2 + 0.3; reset(p, Math.sin(a) * HW * 0.7, Math.cos(a) * HD * 0.7); });
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      for (const t of tiles) if (t.pop > 0) { t.pop = Math.max(0, t.pop - dt * 4); t.mesh.position.y = -0.15 + Math.sin(t.pop * Math.PI) * 0.12; }
      if (bucket) { bucket.mesh.rotation.y += dt * 2; bucket.mesh.position.y = 0.55 + Math.sin(g.t * 4) * 0.1; }
      if (!playing) return;
      g.time += dt;
      if (g.clock(35) <= 0) return;
      if (!bucket && (nextB -= dt) <= 0) {
        const t = pick(tiles), mesh = new THREE.Group();
        mesh.add(m('cyl', '#FFFFFF', [0.36, 0.5, 0.36])); mesh.add(m('cyl', '#FF5A5F', [0.38, 0.12, 0.38], [0, 0.1, 0])); mesh.add(m('cyl', '#FFD84A', [0.3, 0.06, 0.3], [0, 0.27, 0]));
        mesh.position.copy(t.mesh.position); stage.add(mesh); bucket = { t, mesh };
      }
      for (const p of players) {
        if (p.bot) {
          p.input.a = 0;
          if ((p.ai.t -= dt) <= 0) {
            p.ai.t = 0.3;
            let best = null, bs = 1e9;
            if (bucket && Math.hypot(bucket.mesh.position.x - p.pos.x, bucket.mesh.position.z - p.pos.z) < 6) best = bucket.t;
            else for (const t of tiles) { if (t.owner === p) continue; const d = Math.hypot(t.mesh.position.x - p.pos.x, t.mesh.position.z - p.pos.z) + Math.random() * 1.6; if (d < bs) { bs = d; best = t; } }
            p.ai.goal = best;
          }
          if (p.ai.goal) seek(p, p.ai.goal.mesh.position.x, p.ai.goal.mesh.position.z, 1, 0.1);
        }
        walk(p, dt, { dash: 10.5, cool: 1.2 });
        fenceRect(p, HW - 0.35, HD - 0.35);
        const i = Math.floor((p.pos.x + HW) / C), j = Math.floor((p.pos.z + HD) / C);
        if (p.ground) paintTile(T(i, j), p);
        if (bucket && Math.hypot(bucket.mesh.position.x - p.pos.x, bucket.mesh.position.z - p.pos.z) < 0.8) {
          for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 5) paintTile(T(bucket.t.i + a, bucket.t.j + b), p);
          fx.burst(V(p.pos.x, 0.5, p.pos.z), p.ch.color, 20, { speed: 5, up: 5, size: 0.2 }); sfx('splash');
          stage.remove(bucket.mesh); bucket = null; nextB = rnd(4, 6.5);
        }
      }
      bump(players);
    };
    const end = g.dispose;
    g.dispose = () => { geo.dispose(); tiles.forEach((t) => t.mesh.material.dispose()); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Crown Keeper
const crown = {
  id: 'crown', name: 'Crown Keeper', btn: 'Dash', min: 2,
  how: 'Grab the crown and keep it. You score for every second you wear it. Bump the wearer to steal it.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, R = 4.8 + players.length * 0.25;
    const g = base(ctx, { cam: camFor(R + 1), score: true }), anim = scenery(stage, world, R);
    deck(stage, R, { fence: true, top: '#E9DDF7', side: '#9461E0', rings: [[R * 0.7, '#F3ECFB'], [R * 0.3, '#FFE7A0']] });
    const cm = new THREE.Group(), gold = glow('#FFC83D', 0.35);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 16, 1, true), gold); band.material.side = THREE.DoubleSide; cm.add(band);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, c = new THREE.Mesh(G.cone, gold); c.scale.set(0.09, 0.24, 0.09); c.position.set(Math.sin(a) * 0.28, 0.2, Math.cos(a) * 0.28); cm.add(c); }
    cm.add(new THREE.Mesh(G.sphere, glow('#FF5A5F', 0.6)).translateY(0.02).translateZ(0.3)); cm.children[cm.children.length - 1].scale.setScalar(0.07);
    g.extras.push(cm);
    let holder = null, immune = 0;
    function drop(x, z) { holder = null; stage.add(cm); cm.position.set(x, 0.5, z); cm.scale.setScalar(1.5); }
    function give(p) { holder = p; p.ch.head.add(cm); cm.position.set(0, 0.48, 0); cm.scale.setScalar(1); cm.rotation.set(0, 0, 0); immune = 0.8; sfx('steal'); fx.ring(V(p.pos.x, 0.05, p.pos.z), '#FFC83D', 2.4, 0.5); }
    drop(0, 0);
    ring(players, R * 0.7);
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      if (!holder) { cm.rotation.y += dt * 2.5; cm.position.y = 0.6 + Math.sin(g.t * 3) * 0.12; }
      if (!playing) return;
      g.time += dt; immune -= dt;
      if (g.clock(45) <= 0) return;
      if (holder) g.live[holder.id] += dt * 10;
      for (const p of players) {
        if (p.bot) {
          p.input.a = 0;
          if (!holder) seek(p, cm.position.x, cm.position.z, 1, 0);
          else if (holder === p) { const t = nearest(p, players); if (t && t.d < 5) flee(p, t.o.pos.x, t.o.pos.z, R); else wander(p, dt, R); }
          else { const d = seek(p, holder.pos.x + holder.vel.x * 0.2, holder.pos.z + holder.vel.z * 0.2, 1, 0); if (d < 2.6 && p.dashT <= 0 && Math.random() < 0.06) tap(p); }
        }
        walk(p, dt, holder === p ? { max: 4.9 } : { dash: 10.5, cool: 1.5 });
        fenceDisc(p, R - 0.45);
        if (!holder && Math.hypot(p.pos.x - cm.position.x, p.pos.z - cm.position.z) < 0.8) give(p);
      }
      bump(players, (a, b) => {
        if (immune > 0 || (holder !== a && holder !== b)) return;
        const from = holder, to = holder === a ? b : a;
        from.stun = 0.5; give(to);
      });
    };
    return g;
  },
};

// ---------------------------------------------------------------- Fruit Dash
const fruit = {
  id: 'fruit', name: 'Fruit Dash', btn: 'Dash',
  how: 'Pick up fruit in the middle and carry it home to the basket in your colour. One at a time. Dash into a carrier to make them drop it.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, R = 5 + n * 0.25;
    const g = base(ctx, { cam: camFor(R + 1), score: true }), anim = scenery(stage, world, R);
    deck(stage, R, { fence: true, top: '#DFF3C8', side: '#5CC47C', rings: [[R * 0.5, '#FFF4DE']] });
    players.forEach((p, i) => {
      const a = (i / n) * Math.PI * 2 + 0.3;
      reset(p, Math.sin(a) * (R - 2), Math.cos(a) * (R - 2));
      p.home = { x: Math.sin(a) * (R - 1), z: Math.cos(a) * (R - 1) };
      const b = new THREE.Group();
      b.add(m('cyl', p.ch.color, [0.62, 0.5, 0.62], [0, 0.25, 0])); b.add(m('cyl', '#FFF4DE', [0.52, 0.06, 0.52], [0, 0.5, 0]));
      const pad = solid(new THREE.CylinderGeometry(1.1, 1.1, 0.05, 32), p.ch.color, 0.04); pad.castShadow = false; b.add(pad);
      b.position.set(p.home.x, 0, p.home.z); stage.add(b);
    });
    const items = [];
    let next = 0.2;
    function make(gold) {
      const mesh = new THREE.Group();
      if (gold) { mesh.add(new THREE.Mesh(G.sphere, glow('#FFC83D', 0.5))); mesh.children[0].scale.set(0.3, 0.4, 0.3); mesh.add(m('cone', '#2FA866', [0.2, 0.35, 0.2], [0, 0.5, 0])); }
      else { mesh.add(m('sphere', pick(['#E8474C', '#F58B2A', '#8CCB3F']), [0.3, 0.28, 0.3])); mesh.add(m('cyl', '#6B4A2A', [0.03, 0.14, 0.03], [0, 0.3, 0])); }
      return mesh;
    }
    function place(it, x, z) { it.by = null; it.x = x; it.z = z; stage.add(it.mesh); it.mesh.position.set(x, 0.32, z); it.cool = 0.5; }
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      if (!playing) return;
      g.time += dt;
      if (g.clock(45) <= 0) return;
      if ((next -= dt) <= 0 && items.filter((it) => !it.by).length < n + 3) {
        next = 1 / (0.5 + n * 0.2);
        const gold = Math.random() < 0.1, it = { gold, mesh: make(gold) }, a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * R * 0.42;
        place(it, Math.sin(a) * d, Math.cos(a) * d); it.cool = 0; items.push(it); g.extras.push(it.mesh);
      }
      for (const it of items) it.cool -= dt;
      for (const p of players) {
        if (p.bot) {
          p.input.a = 0;
          if (p.carry) seek(p, p.home.x, p.home.z, 1, 0.3);
          else { const t = nearest(p, items.filter((it) => !it.by)); if (t) seek(p, t.o.x, t.o.z, 1, 0.1); else { const c = nearest(p, players, (o) => o.carry); if (c) { seek(p, c.o.pos.x, c.o.pos.z, 1, 0); if (c.d < 2.2 && p.dashT <= 0 && Math.random() < 0.05) tap(p); } else wander(p, dt, R * 0.5); } }
        }
        walk(p, dt, { dash: 10.5, cool: 1.4, max: p.carry ? 5 : 5.3 });
        fenceDisc(p, R - 0.45);
        if (!p.carry && !(p.stun > 0)) for (const it of items) if (!it.by && it.cool <= 0 && Math.hypot(it.x - p.pos.x, it.z - p.pos.z) < 0.75) { it.by = p; p.carry = it; p.ch.root.add(it.mesh); it.mesh.position.set(0, 2.6, 0); sfx('pop'); break; }
        if (p.carry && Math.hypot(p.home.x - p.pos.x, p.home.z - p.pos.z) < 1.15) {
          const it = p.carry; g.add(p, it.gold ? 3 : 1); p.carry = null; it.mesh.removeFromParent(); items.splice(items.indexOf(it), 1);
          sfx('coin'); fx.burst(V(p.home.x, 0.9, p.home.z), [p.ch.color, '#FFFFFF'], it.gold ? 16 : 8, { speed: 3, up: 4.5, size: 0.14, life: 0.6 });
        }
      }
      bump(players, (a, b) => {
        for (const v of [a, b]) if (v.dashing > 0.27 && v.carry) { const it = v.carry; v.carry = null; v.stun = 0.4; place(it, v.pos.x, v.pos.z); sfx('steal'); }
      });
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.carry = null; p.home = null; }); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Ghost Tag
const ghost = {
  id: 'ghost', name: 'Ghost Tag', btn: 'Dash', min: 2,
  how: 'Ghosts chase everyone else. Get touched and you turn into a ghost too. Stay free as long as you can, or catch as many as you can.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, R = 5.6 + n * 0.3;
    const g = base(ctx, { cam: camFor(R + 1), score: true }), anim = scenery(stage, world, R);
    deck(stage, R, { fence: true, top: '#3B3558', side: '#6B4A8C', rings: [[R * 0.7, '#453E66'], [R * 0.35, '#504874']] });
    g.notes = {};
    const sheet = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9, transparent: true, opacity: 0.93 });
    function haunt(p, first) {
      p.ghost = true; p.first = first; p.stun = first ? 0 : 1.5;
      const hood = new THREE.Group(), s = new THREE.Mesh(G.sphere, sheet);
      s.scale.set(0.66, 1.02, 0.66); s.position.y = 0.82; hood.add(s);
      const skirt = new THREE.Mesh(G.cyl, sheet); skirt.scale.set(0.66, 0.6, 0.66); skirt.position.y = 0.32; hood.add(skirt);
      [-1, 1].forEach((k) => hood.add(m('sphere', '#2B2140', [0.09, 0.13, 0.05], [k * 0.2, 1.2, 0.6])));
      g.attach(p, hood);
      g.notes[p.id] = 'You are a GHOST. Catch the others!';
      if (!first) { sfx('boom'); fx.burst(V(p.pos.x, 1, p.pos.z), ['#FFFFFF', '#C9BEEA'], 16, { speed: 4, up: 4 }); ctx.refresh(); }
    }
    ring(players, R * 0.7);
    players.forEach((p) => { p.ghost = false; g.notes[p.id] = 'Run from the ghosts!'; });
    players.slice().sort(() => Math.random() - 0.5).slice(0, Math.max(1, Math.round(n / 6))).forEach((p) => { haunt(p, true); reset(p, rnd(-1, 1), rnd(-1, 1)); p.ghost = true; });
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      if (!playing) return;
      g.time += dt;
      const free = players.filter((p) => !p.ghost);
      g.clock(40);
      g.info = free.length + ' free · ' + g.info;
      if (!free.length && !g.done) return void g.byScore();
      if (g.done) return;
      for (const p of players) {
        g.live[p.id] += dt * (p.ghost ? (p.first ? 7 : 0) : 10);
        if (p.bot) {
          p.input.a = 0;
          if (p.ghost) { const t = nearest(p, free); if (t) seek(p, t.o.pos.x + t.o.vel.x * 0.25, t.o.pos.z + t.o.vel.z * 0.25, 1, 0); }
          else { const t = nearest(p, players, (o) => o.ghost); if (t && t.d < 6) { flee(p, t.o.pos.x, t.o.pos.z, R); if (t.d < 1.7 && p.dashT <= 0) tap(p); } else wander(p, dt, R); }
        }
        walk(p, dt, p.ghost ? { max: 5.15 } : { dash: 10.5, cool: 1.8 });
        fenceDisc(p, R - 0.45);
      }
      bump(players, (a, b) => {
        if (a.ghost === b.ghost) return;
        const gh = a.ghost ? a : b, hu = a.ghost ? b : a;
        if (gh.stun > 0) return;
        g.add(gh, 60); haunt(hu, false);
      });
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => (p.ghost = false)); sheet.dispose(); end(); };
    return g;
  },
};

// ---------------------------------------------------------------- Goal Rush
const goal = {
  id: 'goal', name: 'Goal Rush', btn: 'Dash', min: 2,
  how: 'Two teams, one big ball. Push it into the other team\'s goal. Dash into it for a big kick.',
  create(ctx) {
    const { stage, players, world, sfx, fx } = ctx, n = players.length, HW = 7 + n * 0.2, HD = 4.6 + n * 0.1, GZ = 2.2, BR = 0.75;
    const g = base(ctx, { cam: camFor(HW + 1.5), score: true }), anim = scenery(stage, world, HW);
    const TEAM = [['CORAL', '#FF6B5E'], ['BLUE', '#4F8CF0']];
    stage.add(solid(new RoundedBoxGeometry(HW * 2 + 1.2, 0.8, HD * 2 + 1.2, 3, 0.2), '#6FCB62', -0.4));
    const line = (w, d, x, z) => { const o = m('box', '#FFFFFF', [w, 0.02, d], [x, 0.012, z]); o.castShadow = false; stage.add(o); };
    line(0.12, HD * 2, 0, 0); line(HW * 2, 0.12, 0, HD); line(HW * 2, 0.12, 0, -HD); line(0.12, HD * 2, HW, 0); line(0.12, HD * 2, -HW, 0);
    const circle = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.02, 48), new THREE.MeshBasicMaterial({ color: '#FFFFFF' })); circle.rotation.x = -Math.PI / 2; circle.position.y = 0.02; stage.add(circle);
    [-1, 1].forEach((s) => {
      const c = TEAM[s < 0 ? 0 : 1][1];
      [-GZ, GZ].forEach((z) => stage.add(m('cyl', '#FFFFFF', [0.12, 1.7, 0.12], [s * HW, 0.85, z])));
      stage.add(m('box', '#FFFFFF', [0.2, 0.2, GZ * 2 + 0.24], [s * HW, 1.75, 0]));
      const net = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.45 })); net.scale.set(1, 1.7, GZ * 2); net.position.set(s * (HW + 0.55), 0.85, 0); stage.add(net);
    });
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(BR, 1), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5, flatShading: true }));
    ball.castShadow = true; stage.add(ball);
    const bv = V(), score = [0, 0];
    let pause = 0;
    g.notes = {};
    players.forEach((p, i) => {
      p.team = i % 2;
      const ringM = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 28), new THREE.MeshBasicMaterial({ color: TEAM[p.team][1], side: THREE.DoubleSide }));
      ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; g.attach(p, ringM);
      g.notes[p.id] = `You are on team ${TEAM[p.team][0]}. Score in the ${p.team ? 'LEFT' : 'RIGHT'} goal.`;
    });
    function kickoff() {
      ball.position.set(0, BR, 0); bv.set(0, 0, 0);
      const per = [0, 0];
      players.forEach((p) => { const k = per[p.team]++, s = p.team ? 1 : -1, col = Math.floor(k / 3), row = k % 3; reset(p, s * (2.6 + col * 2.2), (row - 1) * 2.4 * (HD / 5), s > 0 ? -Math.PI / 2 : Math.PI / 2); p.keeper = k === 2; });
    }
    kickoff();
    g.update = (dt, playing) => {
      g.t += dt; anim(g.t);
      ball.rotation.x += bv.z * dt * 1.2; ball.rotation.z -= bv.x * dt * 1.2;
      if (!playing) return;
      g.time += dt;
      const left = g.clock(60);
      g.info = `${TEAM[0][0]} ${score[0]} : ${score[1]} ${TEAM[1][0]} · ${Math.max(0, Math.ceil(left))} s`;
      if (g.done) {
        const w = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
        g.ranking = players.slice().sort((a, b) => (a.team === w ? 0 : 1) - (b.team === w ? 0 : 1)).map((p) => p.id);
        players.forEach((p) => (g.placeOf[p.id] = w < 0 ? 3 : p.team === w ? 1 : 5));
        return;
      }
      if (pause > 0) { pause -= dt; if (pause <= 0) kickoff(); return; }
      for (const p of players) {
        if (p.bot) {
          p.input.a = 0;
          const gx = p.team ? -HW : HW, bx = ball.position.x, bz = ball.position.z;
          if (p.keeper && Math.hypot(bx - p.pos.x, bz - p.pos.z) > 3.5) seek(p, -gx * 0.7, bz * 0.6, 0.8, 0.3);
          else {
            let dx = bx - gx, dz = bz, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            const behind = (p.pos.x - bx) * dx + (p.pos.z - bz) * dz > 0.3;
            if (behind) { const d = seek(p, bx, bz, 1, 0); if (d < 1.9 && p.dashT <= 0 && Math.random() < 0.1) tap(p); }
            else seek(p, bx + dx * 1.4 + (p.ai.r - 0.35), bz + dz * 1.4 + Math.sign(p.pos.z - bz || 1) * 0.9, 1, 0.1);
          }
        }
        walk(p, dt, { dash: 10.5, cool: 1.2 });
        fenceRect(p, HW - 0.3, HD - 0.3);
        const dx = ball.position.x - p.pos.x, dz = ball.position.z - p.pos.z, d = Math.hypot(dx, dz);
        if (d < BR + 0.42 && d > 1e-3 && p.pos.y < 1) {
          const nx = dx / d, nz = dz / d, rel = (p.vel.x - bv.x) * nx + (p.vel.z - bv.z) * nz;
          ball.position.x = p.pos.x + nx * (BR + 0.42); ball.position.z = p.pos.z + nz * (BR + 0.42);
          if (rel > 0) { const k = rel * 1.5 + (p.dashing > 0 ? 6 : 0); bv.x += nx * k; bv.z += nz * k; if (p.dashing > 0) sfx('bump'); }
        }
      }
      bump(players);
      const sp = bv.length(); if (sp > 17) bv.multiplyScalar(17 / sp);
      bv.multiplyScalar(1 - Math.min(1, 0.85 * dt));
      ball.position.x += bv.x * dt; ball.position.z += bv.z * dt;
      if (Math.abs(ball.position.z) > HD - BR) { ball.position.z = Math.sign(ball.position.z) * (HD - BR); bv.z *= -0.8; }
      if (Math.abs(ball.position.x) > HW - BR) {
        if (Math.abs(ball.position.z) < GZ - 0.2) {
          if (Math.abs(ball.position.x) > HW + 0.1) {
            const t = ball.position.x > 0 ? 0 : 1;
            score[t]++; pause = 1.6; sfx('win');
            players.forEach((p) => { g.live[p.id] = score[p.team]; p.mood = p.team === t ? 'cheer' : ''; });
            fx.burst(V(ball.position.x, 1.2, ball.position.z), [TEAM[t][1], '#FFFFFF'], 30, { speed: 6, up: 7, size: 0.2 });
            g.call = { text: 'GOAL!  ' + TEAM[t][0], color: TEAM[t][1] };
            setTimeout(() => { if (g.call && g.call.text.startsWith('GOAL')) g.call = null; }, 1500);
            if (score[t] >= 5) g.time = 60;
          }
        } else { ball.position.x = Math.sign(ball.position.x) * (HW - BR); bv.x *= -0.8; }
      }
    };
    const end = g.dispose;
    g.dispose = () => { players.forEach((p) => { p.team = null; p.keeper = false; }); end(); };
    return g;
  },
};

export default [star, paint, crown, fruit, ghost, goal];
