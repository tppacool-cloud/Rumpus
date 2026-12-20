// Shared building blocks for the minigames: movement, bumping, scoring, bots, arenas.
import { THREE, m, mat, pine, tree } from './world.js';

let SFX = () => {}, FX = null;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
export const camFor = (r, k = 1) => ({ pos: [0, (2.5 * r + 1) * k, 1.85 * r + 1], look: [0, -0.8, 0.09 * r] });

// Every game starts from this: who is out, the ending, the score.
export function base(ctx, o = {}) {
  const { players, fx, sfx, world } = ctx;
  SFX = sfx; FX = fx;
  const g = {
    done: false, ranking: [], out: [], t: 0, time: 0, endT: -1, live: null, info: '', call: null, cam: o.cam, extras: [], placeOf: null,
    alive: () => players.filter((p) => p.alive),
    // sticks a prop on a character; it is taken off again when the game ends
    attach(p, mesh, part) { (part ? p.ch[part] : p.ch.root).add(mesh); g.extras.push(mesh); return mesh; },
    kill(p, how) {
      if (!p.alive) return;
      p.alive = false;
      g.out.push(p.id);
      if (p.pos.y < world.SEA_Y + 0.6) {
        fx.burst(V(p.pos.x, world.SEA_Y + 0.1, p.pos.z), ['#FFFFFF', '#BFF3F1', p.ch.color], 18, { speed: 3.4, up: 7, size: 0.2 });
        fx.ring(V(p.pos.x, world.SEA_Y + 0.05, p.pos.z), '#FFFFFF', 4, 1);
        sfx('splash');
      } else {
        fx.burst(V(p.pos.x, p.pos.y + 0.8, p.pos.z), ['#FFFFFF', '#FFD84A', p.ch.color], 16, { speed: 4, up: 5, size: 0.2 });
        fx.ring(V(p.pos.x, p.pos.y + 0.05, p.pos.z), p.ch.color, 2.4, 0.5);
        sfx(how || 'pop');
      }
      ctx.onOut(p);
    },
    sink(p) { if (p.alive && p.pos.y < world.SEA_Y) g.kill(p); },
    // last one standing: call every frame while playing
    last(dt, min) {
      const a = g.alive().length, need = min != null ? min : (players.length > 1 ? 1 : 0);
      if (g.endT < 0 && a <= need) g.endT = a ? 1.3 : 0.8;
      if (g.endT < 0 && g.time > (o.cap || 60)) { // long enough: everyone still standing shares first place
        g.endT = 0.01; g.placeOf = {};
        g.alive().forEach((p) => (g.placeOf[p.id] = 1));
        g.out.slice().reverse().forEach((id, i) => (g.placeOf[id] = a + i + 1));
      }
      if (g.endT >= 0 && (g.endT -= dt) <= 0 && !g.done) { g.ranking = g.alive().map((p) => p.id).concat(g.out.slice().reverse()); g.done = true; }
      return g.endT >= 0;
    },
    // a countdown in the top bar; ends the game by score when it runs out
    clock(total) {
      g.left = total - g.time;
      g.info = Math.max(0, Math.ceil(g.left)) + ' s';
      if (g.left <= 0 && !g.done) g.byScore();
      return g.left;
    },
    add(p, n) { g.live[p.id] = Math.max(0, (g.live[p.id] || 0) + n); },
    byScore() {
      const sorted = players.slice().sort((a, b) => (g.live[b.id] || 0) - (g.live[a.id] || 0));
      g.ranking = sorted.map((p) => p.id);
      g.placeOf = {};
      sorted.forEach((p, i) => { g.placeOf[p.id] = i && g.live[p.id] === g.live[sorted[i - 1].id] ? g.placeOf[sorted[i - 1].id] : i + 1; });
      g.done = true;
    },
    dispose() { for (const e of g.extras) e.removeFromParent(); if (o.dispose) o.dispose(); },
  };
  if (o.score) { g.live = {}; players.forEach((p) => (g.live[p.id] = 0)); }
  return g;
}

export function reset(p, x, z, yaw) {
  p.pos.set(x, 0, z); p.vel.set(0, 0, 0);
  p.vy = 0; p.ground = true; p.alive = true; p.prevA = 0; p.stun = 0; p.dashT = 0; p.dashing = 0; p.mood = '';
  p.yawT = yaw == null ? Math.atan2(-x, -z) : yaw;
  p.input.a = 0; if (p.bot) p.input.x = p.input.y = 0;
  p.ai = { t: rnd(0, 0.4), x, z, r: rnd(0.15, 0.55), n: 0 };
}
export function ring(players, r) {
  players.forEach((p, i) => { const a = (i / players.length) * Math.PI * 2 + 0.3; reset(p, Math.sin(a) * r, Math.cos(a) * r * 0.95); });
}
// Standing in rows facing the camera (for games where nobody walks).
export function rows(players, gap = 1.5, z0 = 1.5) {
  const per = players.length > 6 ? Math.ceil(players.length / 2) : players.length;
  players.forEach((p, i) => { const row = Math.floor(i / per), k = i % per, n = Math.min(per, players.length - row * per); reset(p, (k - (n - 1) / 2) * gap, z0 - row * 2.2, 0); });
  return per;
}

// One step of walking. o: max, grip, jump, dash (speed), cool, floor(x, z) -> height or null, push [ax, az]
export function walk(p, dt, o = {}) {
  const inp = p.input, max = o.max || 5.3;
  let ix = inp.x, iz = -inp.y, ev = '';
  const il = Math.hypot(ix, iz);
  if (il > 1) { ix /= il; iz /= il; }
  if (p.stun > 0) { p.stun -= dt; ix = iz = 0; }
  if (p.dashing > 0) p.dashing -= dt;
  else { const k = Math.min(1, (p.ground ? o.grip || 12 : 3.2) * dt); p.vel.x += (ix * max - p.vel.x) * k; p.vel.z += (iz * max - p.vel.z) * k; }
  if (o.push) { p.vel.x += o.push[0] * dt; p.vel.z += o.push[1] * dt; }
  const press = inp.a && !p.prevA && !(p.stun > 0);
  p.prevA = inp.a;
  if (o.jump && press && p.ground) { p.vy = 7.6; p.ground = false; SFX('jump'); ev = 'jump'; }
  if (o.dash) {
    p.dashT -= dt;
    if (press && p.dashT <= 0) {
      let dx = ix, dz = iz;
      if (il < 0.2) { dx = Math.sin(p.yawT); dz = Math.cos(p.yawT); } else { dx /= Math.min(1, il); dz /= Math.min(1, il); }
      p.vel.x = dx * o.dash; p.vel.z = dz * o.dash; p.dashing = 0.2; p.dashT = o.cool || 1.1;
      SFX('dash'); ev = 'dash';
      FX.burst(V(p.pos.x, 0.3, p.pos.z), '#FFFFFF', 5, { speed: 1.5, up: 1.5, size: 0.14, life: 0.4 });
    }
  }
  const wasGround = p.ground;
  p.vy -= 22 * dt;
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.pos.y += p.vy * dt;
  const fy = o.floor ? o.floor(p.pos.x, p.pos.z, p) : 0;
  if (fy != null && p.vy <= 0.01 && ((p.pos.y <= fy && p.pos.y > fy - 0.4) || (wasGround && p.pos.y - fy < 0.25))) {
    if (!wasGround && p.vy < -5) FX.ring(V(p.pos.x, fy + 0.03, p.pos.z), '#FFFFFF', 1.1, 0.35);
    p.pos.y = fy; p.vy = 0; p.ground = true;
  } else p.ground = false;
  if (fy == null && p.pos.y < -0.55) { const d = 1 - Math.min(1, 4 * dt); p.vel.x *= d; p.vel.z *= d; }
  if (Math.hypot(p.vel.x, p.vel.z) > 0.6) p.yawT = Math.atan2(p.vel.x, p.vel.z);
  return ev;
}
export function fenceDisc(p, r) {
  const d = Math.hypot(p.pos.x, p.pos.z);
  if (d <= r) return;
  const nx = p.pos.x / d, nz = p.pos.z / d, out = p.vel.x * nx + p.vel.z * nz;
  p.pos.x = nx * r; p.pos.z = nz * r;
  if (out > 0) { p.vel.x -= nx * out * 1.3; p.vel.z -= nz * out * 1.3; }
}
export function fenceRect(p, hw, hd) {
  if (p.pos.x > hw) { p.pos.x = hw; p.vel.x = Math.min(0, p.vel.x); } else if (p.pos.x < -hw) { p.pos.x = -hw; p.vel.x = Math.max(0, p.vel.x); }
  if (p.pos.z > hd) { p.pos.z = hd; p.vel.z = Math.min(0, p.vel.z); } else if (p.pos.z < -hd) { p.pos.z = -hd; p.vel.z = Math.max(0, p.vel.z); }
}
// Characters bump off each other. A dashing player hits much harder. onHit(a, b) for tagging and stealing.
export function bump(list, onHit, r = 0.42, shove = 9) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.alive || Math.abs(a.pos.y - b.pos.y) > 0.8) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d >= r * 2 || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, push = (r * 2 - d) / 2;
      a.pos.x -= nx * push; a.pos.z -= nz * push; b.pos.x += nx * push; b.pos.z += nz * push;
      const rel = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
      if (rel > 0) {
        const ad = a.dashing > 0, bd = b.dashing > 0;
        if (ad && !bd) { b.vel.x = nx * shove; b.vel.z = nz * shove; b.dashing = 0.28; a.vel.x *= 0.3; a.vel.z *= 0.3; a.dashing = 0; SFX('bump'); FX.burst(V(b.pos.x, 0.8, b.pos.z), '#FFFFFF', 6, { speed: 3, up: 3, size: 0.13, life: 0.4 }); }
        else if (bd && !ad) { a.vel.x = -nx * shove; a.vel.z = -nz * shove; a.dashing = 0.28; b.vel.x *= 0.3; b.vel.z *= 0.3; b.dashing = 0; SFX('bump'); FX.burst(V(a.pos.x, 0.8, a.pos.z), '#FFFFFF', 6, { speed: 3, up: 3, size: 0.13, life: 0.4 }); }
        else { a.vel.x -= nx * rel * 0.9; a.vel.z -= nz * rel * 0.9; b.vel.x += nx * rel * 0.9; b.vel.z += nz * rel * 0.9; if (rel > 3) SFX('bump'); }
      }
      if (onHit) onHit(a, b);
    }
  }
}

// ---------- bot helpers ----------
export function seek(p, x, z, s = 1, stopAt = 0.25) {
  const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
  if (d > stopAt) { p.input.x = (dx / d) * s; p.input.y = (-dz / d) * s; } else { p.input.x = p.input.y = 0; }
  return d;
}
// Run from (x, z) but curve back toward the middle near the edge of a round floor of radius R.
export function flee(p, x, z, R, s = 1) {
  let dx = p.pos.x - x, dz = p.pos.z - z;
  const d = Math.hypot(dx, dz) || 1, c = Math.hypot(p.pos.x, p.pos.z);
  dx /= d; dz /= d;
  if (R && c > R * 0.6) { const k = (c - R * 0.6) / (R * 0.4) * 1.6; dx += (-p.pos.x / c) * k + (-p.pos.z / c) * 0.6 * k; dz += (-p.pos.z / c) * k + (p.pos.x / c) * 0.6 * k; }
  const l = Math.hypot(dx, dz) || 1;
  p.input.x = (dx / l) * s; p.input.y = (-dz / l) * s;
}
export function wander(p, dt, R, s = 0.7) {
  p.ai.t -= dt;
  if (p.ai.t <= 0) { p.ai.t = rnd(0.8, 2.4); const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * R * 0.8; p.ai.x = Math.sin(a) * d; p.ai.z = Math.cos(a) * d; }
  seek(p, p.ai.x, p.ai.z, s, 0.4);
}
export function nearest(p, list, ok) {
  let best = null, bd = 1e9;
  for (const o of list) { if (o === p || (ok && !ok(o))) continue; const d = Math.hypot((o.pos ? o.pos.x : o.x) - p.pos.x, (o.pos ? o.pos.z : o.z) - p.pos.z); if (d < bd) { bd = d; best = o; } }
  return best && { o: best, d: bd };
}
export function tap(p) { p.input.a = 1; p.prevA = 0; }

// ---------- arenas ----------
const big = (r, r2, h, seg = 64) => new THREE.CylinderGeometry(r, r2, h, seg);
export function solid(geo, color, y = 0, rough = 0.7) {
  const o = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, rough) : color);
  o.position.y = y; o.castShadow = o.receiveShadow = true;
  return o;
}
// A round wooden deck with its top at y = 0. o: top, side, rings [[radius, colour]...], fence
export function deck(stage, r, o = {}) {
  const g = new THREE.Group();
  g.add(solid(big(r, r * 0.96, 0.8), o.side || '#E9BE62', -0.4));
  const top = solid(big(r - 0.12, r - 0.12, 0.06), o.top || '#FFF4DE', 0.0);
  top.castShadow = false; g.add(top);
  (o.rings || []).forEach(([rr, c], i) => { const d = solid(big(rr, rr, 0.06), c, 0.012 * (i + 1)); d.castShadow = false; g.add(d); });
  g.add(solid(big(r * 0.35, r * 0.28, 3.2, 24), '#C99A5B', -2.2));
  if (o.fence) {
    const rail = solid(new THREE.TorusGeometry(r + 0.15, 0.1, 8, 72), '#FF8A5B', 0.55);
    rail.rotation.x = Math.PI / 2; g.add(rail);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const post = m('cyl', '#6B4A8C', [0.09, 0.62, 0.09], [Math.sin(a) * (r + 0.15), 0.3, Math.cos(a) * (r + 0.15)]); g.add(post); }
  }
  stage.add(g);
  return g;
}
export function ringMesh(ri, ro, h, color) {
  const pts = [[ri, 0], [ro, 0], [ro, -h], [ri, -h], [ri, 0]].map(([x, y]) => new THREE.Vector2(Math.max(0.001, x), y));
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, side: THREE.DoubleSide }));
  o.receiveShadow = true;
  return o;
}
// Buoys round the arena and little islands behind it. Returns an animate(t) function.
export function scenery(stage, world, R) {
  const buoys = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = new THREE.Group();
    b.add(m('sphere', i % 2 ? '#FF5A5F' : '#FFFFFF', [0.42, 0.42, 0.42]));
    b.add(m('cyl', '#2B2140', [0.05, 0.6, 0.05], [0, 0.5, 0]));
    b.add(m('sphere', '#FFD36B', [0.12, 0.12, 0.12], [0, 0.85, 0]));
    b.position.set(Math.cos(a) * (R + 4.5), world.SEA_Y + 0.1, Math.sin(a) * (R + 3.6));
    stage.add(b); buoys.push(b);
  }
  [[-R - 10, -R - 8, 4.2], [R + 9, -R - 12, 5.2], [-3, -R - 20, 3.4]].forEach(([x, z, s]) => {
    const isl = new THREE.Group();
    isl.add(m('cyl', '#EBCB8B', [s, 1.2, s]));
    isl.add(m('cyl', '#8ED16F', [s * 0.9, 0.5, s * 0.9], [0, 0.7, 0]));
    for (let k = 0; k < 4; k++) { const t = (k % 2 ? pine : tree)(1.1 + (k % 3) * 0.25); t.position.set((k - 1.5) * s * 0.36, 0.9, ((k * 7) % 3 - 1) * s * 0.3); isl.add(t); }
    isl.position.set(x, world.SEA_Y, z);
    stage.add(isl);
  });
  return (t) => { buoys.forEach((b, i) => { b.position.y = world.SEA_Y + 0.1 + Math.sin(t * 1.6 + i) * 0.1; b.rotation.z = Math.sin(t * 1.2 + i) * 0.12; }); };
}
let starG = null;
export function starGeo() {
  if (starG) return starG;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  starG = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  starG.center();
  return starG;
}
export function glow(color, k = 0.6) { return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 }); }
export function shadowDisc(r = 1) {
  const o = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: '#2B2140', transparent: true, opacity: 0.3, depthWrite: false }));
  o.rotation.x = -Math.PI / 2; o.position.y = 0.05;
  return o;
}
