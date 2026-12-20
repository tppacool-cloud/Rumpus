// TILE DROP: hex tiles flash, then fall into the sea. Jump the gaps. Last one standing wins.
import { THREE, m, mat, pine, tree } from './world.js';

const R = 1.0, SQ3 = Math.sqrt(3);
const TOPS = ['#FFFBF0', '#DCEFFF', '#FFEDB8'], SIDES = ['#E3D2B4', '#9FC3E6', '#E9BE62'];
const WARN = new THREE.Color('#FF4F5E'), WHITE = new THREE.Color('#FFFFFF');
const MAX = 5.3, JUMP = 7.6, GRAV = 22, PR = 0.42;

export default {
  id: 'tiledrop',
  name: 'Tile Drop',
  how: 'Flashing tiles are about to fall. Get off them, jump the gaps, and be the last one standing.',
  btn: 'Jump',

  create(ctx) {
    const { stage, players, fx, sfx, world } = ctx;
    const N = players.length <= 4 ? 3 : players.length <= 8 ? 4 : 5; // smaller floor for a smaller crowd
    const S = (N + 0.6) / 5.6, AR = R * SQ3 * N;
    const tiles = new Map();
    const hexGeo = new THREE.CylinderGeometry(R * 0.95, R * 0.86, 0.7, 6);
    for (let q = -N; q <= N; q++) {
      for (let r = Math.max(-N, -q - N); r <= Math.min(N, -q + N); r++) {
        const k = (((q - r) % 3) + 3) % 3;
        const top = new THREE.MeshStandardMaterial({ color: TOPS[k], roughness: 0.55 });
        const mesh = new THREE.Mesh(hexGeo, [mat(SIDES[k], 0.7), top, mat(SIDES[k], 0.7)]);
        const x = R * SQ3 * (q + r / 2), z = R * 1.5 * r;
        mesh.position.set(x, -0.35, z);
        mesh.castShadow = true; mesh.receiveShadow = true;
        stage.add(mesh);
        tiles.set(q + ',' + r, { q, r, x, z, mesh, top, base: new THREE.Color(TOPS[k]), state: 0, timer: 0, total: 1, vy: 0, drop: 0, spin: (Math.random() - 0.5) * 2 });
      }
    }
    // scenery: buoys in a ring, two little islands behind
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const b = new THREE.Group();
      b.add(m('sphere', i % 2 ? '#FF5A5F' : '#FFFFFF', [0.42, 0.42, 0.42], [0, 0, 0]));
      b.add(m('cyl', '#2B2140', [0.05, 0.6, 0.05], [0, 0.5, 0]));
      b.add(m('sphere', '#FFD36B', [0.12, 0.12, 0.12], [0, 0.85, 0]));
      b.position.set(Math.cos(a) * 13.4 * S, world.SEA_Y + 0.1, Math.sin(a) * 12.4 * S);
      b.userData.ph = i;
      stage.add(b);
    }
    const buoys = stage.children.filter((o) => o.userData.ph != null);
    [[-19, -17, 4.2], [18, -21, 5.2], [-3, -29, 3.4]].forEach(([x, z, s], i) => {
      const isl = new THREE.Group();
      isl.add(m('cyl', '#EBCB8B', [s, 1.2, s], [0, 0, 0]));
      isl.add(m('cyl', '#8ED16F', [s * 0.9, 0.5, s * 0.9], [0, 0.7, 0]));
      for (let k = 0; k < 4; k++) { const t = (k % 2 ? pine : tree)(1.1 + (k % 3) * 0.25); t.position.set((k - 1.5) * s * 0.36, 0.9, ((k * 7) % 3 - 1) * s * 0.3); isl.add(t); }
      isl.position.set(x, world.SEA_Y, z);
      stage.add(isl);
    });

    function tileAt(x, z) {
      const fq = (SQ3 / 3 * x - z / 3) / R, fr = (2 / 3 * z) / R;
      let rq = Math.round(fq), rr = Math.round(fr);
      const rs = Math.round(-fq - fr);
      const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs + fq + fr);
      if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
      return tiles.get(rq + ',' + rr);
    }
    const standable = (t) => !!t && (t.state < 2 || (t.state === 2 && t.drop < 0.3));
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
    const neighbours = (t) => DIRS.map(([a, b]) => tiles.get((t.q + a) + ',' + (t.r + b))).filter(Boolean);

    // players start in a ring
    players.forEach((p, i) => {
      const a = (i / players.length) * Math.PI * 2 + 0.3, d = AR * (players.length > 6 ? (i % 2 ? 0.4 : 0.74) : 0.55);
      p.pos.set(Math.sin(a) * d, 0, Math.cos(a) * d * 0.9);
      p.vel.set(0, 0, 0); p.vy = 0; p.ground = true; p.alive = true; p.prevA = 0;
      p.yawT = Math.atan2(-p.pos.x, -p.pos.z);
      p.ai = { tx: p.pos.x, tz: p.pos.z, think: Math.random() * 0.4, react: 0.25 + Math.random() * 0.6, jump: 0 };
    });

    const game = {
      cam: { pos: [0, 22.6 * S, 16.2 * S], look: [0, -1, 0.75 * S] },
      done: false, ranking: [], out: [], time: 0, wave: 0, next: 2.4, endT: -1,
      aliveCount() { return players.filter((p) => p.alive).length; },

      startWave() {
        const solid = [...tiles.values()].filter((t) => t.state === 0);
        if (!solid.length) return;
        let want = Math.min(solid.length, Math.ceil(solid.length * 0.13) + 1 + Math.floor(game.wave / 3));
        const warn = Math.max(0.95, 1.9 - game.wave * 0.07);
        let guard = 0;
        while (want > 0 && guard++ < 40) {
          let t = solid[Math.floor(Math.random() * solid.length)];
          let size = 1 + Math.floor(Math.random() * 4);
          while (t && size-- > 0 && want > 0) {
            if (t.state === 0) { t.state = 1; t.timer = t.total = warn + Math.random() * 0.15; want--; }
            const ns = neighbours(t).filter((n) => n.state === 0);
            t = ns[Math.floor(Math.random() * ns.length)];
          }
        }
        game.wave++;
        game.next = Math.max(1.25, 2.7 - game.wave * 0.1);
        sfx('warn');
      },

      bot(p, dt) {
        const ai = p.ai, cur = tileAt(p.pos.x, p.pos.z);
        const danger = !cur || cur.state >= 2 || (cur.state === 1 && cur.total - cur.timer > ai.react);
        ai.think -= dt;
        if (ai.think <= 0) {
          ai.think = 0.2 + Math.random() * 0.3;
          const target = tileAt(ai.tx, ai.tz);
          if (danger || !target || target.state !== 0 || Math.random() < 0.08) {
            let best = null, bs = -1e9;
            for (const t of tiles.values()) {
              if (t.state !== 0) continue;
              const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
              if (d > 6) continue;
              let s = -d * (danger ? 1.4 : 0.35) + neighbours(t).filter((n) => n.state === 0).length * 0.55 + Math.random() * 1.6;
              for (const o of players) if (o !== p && o.alive && Math.hypot(o.pos.x - t.x, o.pos.z - t.z) < 1.2) s -= 1.2;
              if (s > bs) { bs = s; best = t; }
            }
            if (best) { ai.tx = best.x + (Math.random() - 0.5) * 0.5; ai.tz = best.z + (Math.random() - 0.5) * 0.5; }
          }
        }
        const dx = ai.tx - p.pos.x, dz = ai.tz - p.pos.z, d = Math.hypot(dx, dz);
        const inp = p.input;
        if (d > 0.3) { inp.x = dx / d; inp.y = -dz / d; } else { inp.x = inp.y = 0; }
        ai.jump -= dt;
        inp.a = 0;
        if (p.ground && d > 0.9 && ai.jump <= 0) {
          const ahead = tileAt(p.pos.x + (dx / d) * 1.05, p.pos.z + (dz / d) * 1.05);
          if (!standable(ahead) || (ahead.state === 1 && ahead.timer < 0.35)) { inp.a = 1; p.prevA = 0; ai.jump = 0.5; }
        }
      },

      update(dt, playing) {
        game.time += dt;
        // tiles
        for (const t of tiles.values()) {
          if (t.state === 1) {
            if (playing) t.timer -= dt;
            const k = 1 - t.timer / t.total;
            const flash = 0.5 + 0.5 * Math.sin(game.time * (10 + k * 22));
            t.top.color.copy(WARN).lerp(WHITE, flash * 0.55);
            t.mesh.position.y = -0.35 + Math.sin(game.time * 40 + t.q) * 0.03 * (0.4 + k);
            t.mesh.rotation.z = Math.sin(game.time * 31 + t.r) * 0.03 * k;
            if (t.timer <= 0) { t.state = 2; t.vy = 0; sfx('drop'); }
          } else if (t.state === 2) {
            t.vy -= 20 * dt;
            t.drop -= t.vy * dt;
            t.mesh.position.y = -0.35 - t.drop;
            t.mesh.rotation.x += t.spin * dt; t.mesh.rotation.z += t.spin * 0.6 * dt;
            if (t.mesh.position.y < world.SEA_Y - 0.2) {
              t.state = 3; t.mesh.visible = false;
              fx.burst(new THREE.Vector3(t.x, world.SEA_Y + 0.1, t.z), ['#FFFFFF', '#BFF3F1'], 7, { speed: 2.2, up: 4.5, size: 0.16 });
              fx.ring(new THREE.Vector3(t.x, world.SEA_Y + 0.05, t.z), '#EFFFFD', 2.6, 0.8);
            }
          }
        }
        for (const b of buoys) { b.position.y = world.SEA_Y + 0.1 + Math.sin(game.time * 1.6 + b.userData.ph) * 0.1; b.rotation.z = Math.sin(game.time * 1.2 + b.userData.ph) * 0.12; }
        if (!playing) return;

        if (game.endT < 0) { game.next -= dt; if (game.next <= 0) game.startWave(); }

        // players
        for (const p of players) {
          if (!p.alive) continue;
          if (p.bot) game.bot(p, dt);
          const inp = p.input;
          let ix = inp.x, iz = -inp.y;
          const il = Math.hypot(ix, iz);
          if (il > 1) { ix /= il; iz /= il; }
          const k = Math.min(1, (p.ground ? 12 : 3.2) * dt);
          p.vel.x += (ix * MAX - p.vel.x) * k;
          p.vel.z += (iz * MAX - p.vel.z) * k;
          if (inp.a && !p.prevA && p.ground) { p.vy = JUMP; p.ground = false; sfx('jump'); }
          p.prevA = inp.a;
          p.vy -= GRAV * dt;
          p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.pos.y += p.vy * dt;
          const t = tileAt(p.pos.x, p.pos.z);
          if (standable(t) && p.pos.y <= 0 && p.pos.y > -0.5 && p.vy <= 0) {
            if (!p.ground && p.vy < -4) fx.ring(new THREE.Vector3(p.pos.x, 0.03, p.pos.z), '#FFFFFF', 1.1, 0.35);
            p.pos.y = 0; p.vy = 0; p.ground = true;
          } else p.ground = false;
          if (p.pos.y < -0.5) { p.vel.x *= 1 - Math.min(1, 4 * dt); p.vel.z *= 1 - Math.min(1, 4 * dt); }
          if (Math.hypot(p.vel.x, p.vel.z) > 0.6) p.yawT = Math.atan2(p.vel.x, p.vel.z);
          if (p.pos.y < world.SEA_Y) {
            p.alive = false;
            game.out.push(p.id);
            fx.burst(new THREE.Vector3(p.pos.x, world.SEA_Y + 0.1, p.pos.z), ['#FFFFFF', '#BFF3F1', p.ch.color], 18, { speed: 3.4, up: 7, size: 0.2 });
            fx.ring(new THREE.Vector3(p.pos.x, world.SEA_Y + 0.05, p.pos.z), '#FFFFFF', 4, 1);
            sfx('splash');
            ctx.onOut(p);
          }
        }
        // bumping into each other
        for (let i = 0; i < players.length; i++) {
          const a = players[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < players.length; j++) {
            const b = players[j];
            if (!b.alive || Math.abs(a.pos.y - b.pos.y) > 0.8) continue;
            const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
            if (d >= PR * 2 || d < 1e-4) continue;
            const nx = dx / d, nz = dz / d, push = (PR * 2 - d) / 2;
            a.pos.x -= nx * push; a.pos.z -= nz * push; b.pos.x += nx * push; b.pos.z += nz * push;
            const rel = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
            if (rel > 0) {
              a.vel.x -= nx * rel * 0.9; a.vel.z -= nz * rel * 0.9; b.vel.x += nx * rel * 0.9; b.vel.z += nz * rel * 0.9;
              if (rel > 3) sfx('bump');
            }
          }
        }
        // finish
        const alive = game.aliveCount();
        if (game.endT < 0 && (alive <= (players.length > 1 ? 1 : 0))) {
          game.endT = alive ? 1.4 : 0.8;
          // the floor settles under the winner
          for (const t of tiles.values()) if (t.state === 1) { t.state = 0; t.top.color.copy(t.base); t.mesh.position.y = -0.35; t.mesh.rotation.z = 0; }
        }
        if (game.endT >= 0) {
          game.endT -= dt;
          if (game.endT <= 0) {
            game.ranking = players.filter((p) => p.alive).map((p) => p.id).concat(game.out.slice().reverse());
            game.done = true;
          }
        }
      },
      dispose() { hexGeo.dispose(); for (const t of tiles.values()) t.top.dispose(); },
    };
    return game;
  },
};
