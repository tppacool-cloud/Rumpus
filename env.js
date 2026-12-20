// Scenery kit: land, trees, buildings, crowds and everything else the places are built from.
import { THREE, RoundedBoxGeometry, PALETTE, G, m, mat, matT, glowMat, uvw, SEA_Y, tex } from './world.js';

export function seeded(seed = 1) { let s = seed * 7919 + 13; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
const grp = (...c) => { const g = new THREE.Group(); for (const o of c) if (o) g.add(o); return g; };
export const put = (o, x = 0, y = 0, z = 0, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; if (s !== 1) o.scale.multiplyScalar(s); return o; };
const flat = (c, rough = 0.9) => mat(c, rough, { flatShading: true });
const rb = new Map();
// A box with soft edges (shared by size).
export function rbox(w, h, d, color, rad = 0.08, rough) {
  const key = [w, h, d, rad].join(',');
  let geo = rb.get(key);
  if (!geo) { geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)); rb.set(key, geo); }
  const o = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, rough) : color);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const cylGeo = new Map();
export function cyl(rt, rbm, h, color, seg = 24, rough) {
  const key = [rt, rbm, h, seg].join(',');
  let geo = cylGeo.get(key);
  if (!geo) { geo = new THREE.CylinderGeometry(rt, rbm, h, seg); cylGeo.set(key, geo); }
  const o = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, rough) : color);
  o.castShadow = o.receiveShadow = true;
  return o;
}

// A place being built: add things, register moving parts, then run(t) every frame.
export function makeSet(stage) {
  const ticks = [];
  const S = {
    stage,
    add(o, x = 0, y = 0, z = 0, ry = 0, s = 1) { put(o, x, y, z, ry, s); stage.add(o); o.traverse((c) => { if (c.userData.tick) ticks.push(c.userData.tick); }); return o; },
    tick(fn) { ticks.push(fn); },
    run(t) { for (const f of ticks) f(t); },
  };
  return S;
}

// ---------- land ----------
// Outline of a piece of land as [x, z] points: 'blob' (rx, rz), 'rect' (half width, half depth) or 'circle' (r).
export function outline(kind, a, b, o = {}) {
  const pts = [], n = o.n || 56;
  if (kind === 'rect') {
    const r = Math.min(o.r == null ? 1.2 : o.r, a, b), q = 7;
    [[a - r, b - r, 0], [-a + r, b - r, 1], [-a + r, -b + r, 2], [a - r, -b + r, 3]].forEach(([cx, cz, k]) => { for (let i = 0; i <= q; i++) { const t = (k + i / q) * Math.PI / 2; pts.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } });
  } else {
    const w = kind === 'blob' ? (o.wob == null ? 0.1 : o.wob) : 0, s = o.seed || 1;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, k = 1 + w * (Math.sin(3 * t + s) * 0.5 + Math.sin(5 * t + s * 2.3) * 0.3 + Math.sin(2 * t + s * 4.1) * 0.45);
      pts.push([Math.cos(t) * a * k, Math.sin(t) * (kind === 'blob' ? b : a) * k]);
    }
  }
  return pts;
}
function shapeFrom(pts, k = 1) { const s = new THREE.Shape(); pts.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x * k, z * k)); s.closePath(); return s; }
function slabGeo(pts, k, depth, bevel) {
  const geo = new THREE.ExtrudeGeometry(shapeFrom(pts, k), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 });
  geo.rotateX(Math.PI / 2); geo.translate(0, bevel, 0);
  return uvw(geo);
}
// A chunk of land with its top at y. o: top (material), th, side, rock (colours), sea (false on dry ground), foam
export function land(pts, o = {}) {
  const g = new THREE.Group(), y = o.y || 0, th = o.th || 0.5, dry = o.sea === false;
  const layer = (k, y0, depth, bevel, material) => { const me = new THREE.Mesh(slabGeo(pts, k, depth, bevel), material); me.position.y = y0 - 2 * bevel; me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  layer(1, y, th, 0.16, o.top || matT('#86CF63', 'speckle', 1, 0.95));
  const bottom = dry ? (o.bottom == null ? SEA_Y - 0.3 : o.bottom) : SEA_Y - 1.2, taper = o.taper || 0.88;
  const mid = Math.max(bottom, y - th - (o.step || 1.5)), two = mid > bottom + 0.2;
  layer(0.975, y - th + 0.1, y - th + 0.1 - mid, 0.1, matT(o.side || '#D9AE6E', 'speckle', 1, 0.95));
  if (two) layer(taper, mid + 0.05, mid - bottom, 0.1, typeof o.rock === 'object' ? o.rock : matT(o.rock || '#B48A5C', 'speckle', 1, 0.95));
  if (!dry && o.foam !== false) {
    const k = two && mid > SEA_Y ? taper : 0.975;
    const f = [1.07, 1.19].map((s, i) => { const me = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(pts, k * s)).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: i ? 0.22 : 0.6, depthWrite: false, side: THREE.DoubleSide })); me.position.y = SEA_Y + 0.05 - i * 0.02; g.add(me); return me; });
    g.userData.tick = (t) => { f[0].scale.setScalar(1 + Math.sin(t * 1.3) * 0.012); f[1].scale.setScalar(1 + Math.sin(t * 1.3 - 1) * 0.02); };
  }
  return g;
}
// A flat painted patch on the ground (a clearing, a court, a path).
// Painted ground is drawn a touch nearer than the land under it, so the two never flicker.
function onTop(me, y) { const mt = (me.material = me.material.clone()); mt.polygonOffset = true; mt.polygonOffsetFactor = -3; mt.polygonOffsetUnits = -6; me.position.y = y + 0.02; me.receiveShadow = true; return me; }
export function patch(pts, material, y = 0.012) {
  const me = new THREE.Mesh(uvw(new THREE.ShapeGeometry(shapeFrom(pts)).rotateX(Math.PI / 2)), material);
  me.material.side = THREE.DoubleSide;
  return onTop(me, y);
}
export function disc(r, material, y = 0.012, seg = 56) { const me = new THREE.Mesh(uvw(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2)), material); return onTop(me, y); }
export function ringFlat(ri, ro, color, y = 0.02) { const me = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 64).rotateX(-Math.PI / 2), typeof color === 'string' ? mat(color, 0.8) : color); return onTop(me, y); }

// ---------- plants and rocks ----------
export function tree(h = 1, cols = ['#3FAE6A', '#5CC47C', '#2F9A5C', '#7AD68E'], trunk = '#A97848') {
  const g = grp(m('cyl', trunk, [0.15 * h, 1.2 * h, 0.15 * h], [0, 0.6 * h, 0]));
  g.add(m('cyl', trunk, [0.07 * h, 0.5 * h, 0.07 * h], [0.2 * h, 1.0 * h, 0], [0, 0, -0.7]));
  [[0, 1.75, 0, 0.9, 0], [0.5, 1.45, 0.2, 0.62, 1], [-0.5, 1.5, -0.1, 0.6, 2], [0.1, 1.5, -0.5, 0.55, 2], [-0.15, 2.25, 0.1, 0.5, 3], [0.2, 1.6, 0.5, 0.5, 1]].forEach(([x, y, z, s, c]) => g.add(m('sphere', cols[c], [s * h, s * 0.9 * h, s * h], [x * h, y * h, z * h], null, 0.85)));
  return g;
}
export const cherry = (h = 1) => tree(h, ['#F7A8C4', '#FFC4D8', '#EE8FB2', '#FFDCE8'], '#7A5548');
export const autumn = (h = 1) => tree(h, ['#F29A3A', '#F6C24A', '#E06A32', '#FFD66B']);
export const darkTree = (h = 1) => tree(h, ['#235A5E', '#2E6F6C', '#1B484E', '#3A8478'], '#4A3A44');
export function pine(h = 1, snow = false, cols = ['#2F9A5C', '#3FAE6A', '#5CC47C']) {
  const g = grp(m('cyl', '#9A6A3F', [0.13 * h, 0.6 * h, 0.13 * h], [0, 0.3 * h, 0]));
  [[0.78, 1.05, 0.95], [0.6, 0.95, 1.55], [0.42, 0.8, 2.1]].forEach(([r, hh, y], i) => { g.add(m('cone', cols[i], [r * h, hh * h, r * h], [0, y * h, 0], null, 0.85)); if (snow) g.add(m('cone', '#FFFFFF', [r * 0.72 * h, hh * 0.5 * h, r * 0.72 * h], [0, (y + hh * 0.27) * h, 0], null, 0.9)); });
  return g;
}
export function palm(h = 1, lean = 0.25) {
  const g = new THREE.Group();
  let x = 0, y = 0, a = 0;
  for (let i = 0; i < 6; i++) { a += lean / 3; const seg = m('cyl', i % 2 ? '#B98A55' : '#A97848', [0.15 * h * (1 - i * 0.06), 0.5 * h, 0.15 * h * (1 - i * 0.06)], [x + Math.sin(a) * 0.25 * h, y + 0.25 * h, 0], [0, 0, -a]); g.add(seg); x += Math.sin(a) * 0.48 * h; y += Math.cos(a) * 0.48 * h; }
  const top = new THREE.Group(); top.position.set(x, y, 0);
  for (let i = 0; i < 7; i++) { const l = new THREE.Group(); l.rotation.y = (i / 7) * Math.PI * 2; const leaf = m('sphere', i % 2 ? '#3FAE6A' : '#5CC47C', [0.95 * h, 0.07 * h, 0.26 * h], [0.85 * h, -0.18 * h, 0], [0, 0, -0.42], 0.8); l.add(leaf); top.add(l); }
  top.add(m('sphere', '#7A4E2C', [0.16 * h, 0.16 * h, 0.16 * h], [0.12 * h, -0.12 * h, 0.1 * h]), m('sphere', '#7A4E2C', [0.15 * h, 0.15 * h, 0.15 * h], [-0.12 * h, -0.14 * h, -0.05 * h]));
  g.add(top);
  g.userData.tick = (t) => { top.rotation.z = Math.sin(t * 1.1 + x) * 0.05; };
  return g;
}
export function bush(s = 1, c = ['#4DB873', '#6BCB86']) { return grp(m('sphere', c[0], [0.6 * s, 0.45 * s, 0.6 * s], [0, 0.3 * s, 0], null, 0.9), m('sphere', c[1], [0.42 * s, 0.36 * s, 0.42 * s], [0.42 * s, 0.26 * s, 0.1 * s], null, 0.9), m('sphere', c[0], [0.38 * s, 0.3 * s, 0.38 * s], [-0.4 * s, 0.22 * s, -0.1 * s], null, 0.9)); }
export function rock(s = 1, c = '#9AA3B2', seed = 1) {
  const r = seeded(seed), g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const k = s * (i ? 0.35 + r() * 0.3 : 0.7); const o = new THREE.Mesh(G.rock, flat(c)); o.scale.set(k * (0.9 + r() * 0.4), k * (0.7 + r() * 0.5), k * (0.9 + r() * 0.4)); o.position.set(i ? (r() - 0.5) * 1.6 * s : 0, k * 0.45, i ? (r() - 0.5) * 1.2 * s : 0); o.rotation.set(r() * 3, r() * 3, r() * 3); o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}
export function spire(h = 4, c = '#4A3440', seed = 1) { // a tall crag
  const r = seeded(seed), g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(G.rock, flat(c)), k = i ? 0.5 + r() * 0.3 : 1; o.scale.set(h * 0.33 * k, h * (i ? 0.45 + r() * 0.2 : 0.75), h * 0.33 * k); o.position.set(i ? (r() - 0.5) * h * 0.55 : 0, h * (i ? 0.25 : 0.45), i ? (r() - 0.5) * h * 0.5 : 0); o.rotation.y = r() * 3; o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}
export function flowers(n, spread, seed = 1, cols = ['#FFFFFF', '#FFD84A', '#FF9DB0', '#C9A4FF']) {
  const r = seeded(seed), g = new THREE.Group();
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * spread[0], z = (r() - 0.5) * spread[1]; const f = m('sphere', cols[i % cols.length], [0.1, 0.07, 0.1], [x, 0.14, z]); f.castShadow = false; g.add(f, m('cyl', '#4DB873', [0.015, 0.14, 0.015], [x, 0.07, z])); }
  return g;
}
export function tufts(n, spread, seed = 1, c = '#6BCB86') {
  const r = seeded(seed), g = new THREE.Group();
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * spread[0], z = (r() - 0.5) * spread[1]; for (let k = 0; k < 3; k++) { const o = m('cone', c, [0.05, 0.22 + r() * 0.12, 0.05], [x + (k - 1) * 0.07, 0.1, z + (r() - 0.5) * 0.08], [0, 0, (k - 1) * -0.3]); o.castShadow = false; g.add(o); } }
  return g;
}
export function reeds(n = 5, s = 1) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const x = (i - n / 2) * 0.16 * s, h = (0.9 + (i * 37 % 10) / 14) * s; g.add(m('cyl', '#5E9E58', [0.02, h, 0.02], [x, h / 2, (i % 2) * 0.1]), m('sphere', '#7A4E2C', [0.045, 0.14, 0.045], [x, h, (i % 2) * 0.1])); } return g; }
export function mushroom(s = 1, c = '#FF6B6B', glow = false) { return grp(m('cyl', '#FFF4DE', [0.09 * s, 0.26 * s, 0.09 * s], [0, 0.13 * s, 0]), m('sphere', glow ? glowMat(c, 1.1) : c, [0.26 * s, 0.16 * s, 0.26 * s], [0, 0.3 * s, 0])); }
export function cactus(s = 1) { const c = '#4FA868'; return grp(m('sphere', c, [0.3 * s, 0.3 * s, 0.3 * s], [0, 1.7 * s, 0]), m('cyl', c, [0.3 * s, 1.7 * s, 0.3 * s], [0, 0.85 * s, 0]), m('cyl', c, [0.17 * s, 0.6 * s, 0.17 * s], [0.55 * s, 1.15 * s, 0]), m('cyl', c, [0.17 * s, 0.4 * s, 0.17 * s], [0.38 * s, 0.9 * s, 0], [0, 0, 1.57]), m('sphere', c, [0.17 * s, 0.17 * s, 0.17 * s], [0.55 * s, 1.45 * s, 0]), m('cyl', c, [0.15 * s, 0.45 * s, 0.15 * s], [-0.5 * s, 0.85 * s, 0]), m('cyl', c, [0.15 * s, 0.35 * s, 0.15 * s], [-0.34 * s, 0.66 * s, 0], [0, 0, 1.57]), m('sphere', '#FF8FB0', [0.09 * s, 0.07 * s, 0.09 * s], [0, 2.0 * s, 0])); }
export function pumpkin(s = 1, glow = false) { const g = grp(m('sphere', '#F0842A', [0.42 * s, 0.34 * s, 0.42 * s], [0, 0.3 * s, 0]), m('cyl', '#4F7A3A', [0.05 * s, 0.16 * s, 0.05 * s], [0, 0.66 * s, 0])); if (glow) [-1, 1].forEach((k) => g.add(m('cone', glowMat('#FFD23A', 2), [0.07 * s, 0.1 * s, 0.03 * s], [k * 0.14 * s, 0.38 * s, 0.38 * s]))), g.add(m('box', glowMat('#FFD23A', 2), [0.22 * s, 0.05 * s, 0.03 * s], [0, 0.22 * s, 0.4 * s])); return g; }
export function bareTree(h = 1, c = '#3A3048') { const g = grp(m('cyl', c, [0.14 * h, 1.6 * h, 0.14 * h], [0, 0.8 * h, 0])); [[0.5, 1.5, 0.9, -0.8], [-0.45, 1.8, 0.8, 0.7], [0.25, 2.2, 0.7, -0.4], [-0.2, 2.5, 0.6, 0.3]].forEach(([x, y, l, a], i) => { g.add(m('cyl', c, [0.06 * h, l * h, 0.06 * h], [x * h * 0.5, y * h, (i % 2 ? 0.1 : -0.1) * h], [i % 2 ? 0.3 : -0.2, 0, a])); }); return g; }

// ---------- fences, lights, flags ----------
// kind: 'wood' posts and rails, 'rope', 'picket', 'stone' kerb, 'iron' with spikes, 'log' stumps
export function fenceRing(r, kind = 'wood', color) {
  const g = new THREE.Group(), tor = (rr, tube, c, y) => { const o = new THREE.Mesh(new THREE.TorusGeometry(rr, tube, 8, 72), mat(c, 0.75)); o.rotation.x = Math.PI / 2; o.position.y = y; o.castShadow = true; g.add(o); };
  const n = kind === 'picket' ? Math.round(r * 9) : kind === 'log' ? Math.round(r * 4.4) : Math.round(r * 3.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (kind === 'wood') g.add(m('cyl', color || '#B9824F', [0.09, 0.7, 0.09], [x, 0.35, z]), m('sphere', color || '#B9824F', [0.11, 0.08, 0.11], [x, 0.72, z]));
    else if (kind === 'rope') g.add(m('cyl', color || '#C99A5B', [0.08, 0.75, 0.08], [x, 0.37, z]), m('sphere', '#FFF4DE', [0.11, 0.11, 0.11], [x, 0.78, z]));
    else if (kind === 'picket') g.add(put(rbox(0.16, 0.62 + (i % 2) * 0.06, 0.05, color || '#FFFFFF', 0.02), x, 0.31, z, a));
    else if (kind === 'iron') g.add(m('cyl', color || '#2B2140', [0.035, 0.95, 0.035], [x, 0.47, z]), m('cone', color || '#2B2140', [0.07, 0.18, 0.07], [x, 1.02, z]));
    else if (kind === 'log') g.add(m('cyl', i % 2 ? '#A97848' : '#B98A55', [0.21, 0.42 + (i * 7 % 5) * 0.05, 0.21], [x, 0.2, z]));
  }
  if (kind === 'wood') { tor(r, 0.06, color || '#B9824F', 0.55); tor(r, 0.06, color || '#B9824F', 0.28); }
  else if (kind === 'rope') tor(r, 0.045, '#F2E2B8', 0.62);
  else if (kind === 'picket') tor(r, 0.03, '#E9E2D2', 0.38);
  else if (kind === 'iron') { tor(r, 0.035, color || '#2B2140', 0.85); tor(r, 0.035, color || '#2B2140', 0.2); }
  else if (kind === 'stone') { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 10, 72), matT(color || '#C9CED9', 'speckle', 1, 0.9)); o.rotation.x = Math.PI / 2; o.scale.z = 0.8; o.position.y = 0.08; o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}
export function fenceLine(ax, az, bx, bz, color = '#B9824F', h = 0.7) {
  const g = new THREE.Group(), len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / 1.5)), ry = Math.atan2(bx - ax, bz - az);
  for (let i = 0; i <= n; i++) g.add(m('cyl', color, [0.08, h, 0.08], [ax + (bx - ax) * i / n, h / 2, az + (bz - az) * i / n]));
  [0.8, 0.42].forEach((k) => g.add(m('box', color, [0.07, 0.07, len], [(ax + bx) / 2, h * k, (az + bz) / 2], [0, ry, 0])));
  return g;
}
export function lantern(color = '#FFD36B', h = 2.4) {
  return grp(m('cyl', '#4A3A5E', [0.07, h, 0.07], [0, h / 2, 0]), m('cyl', '#4A3A5E', [0.2, 0.1, 0.2], [0, 0.05, 0]), m('sphere', glowMat(color, 1.6), [0.26, 0.3, 0.26], [0, h + 0.2, 0]), m('cone', '#4A3A5E', [0.32, 0.18, 0.32], [0, h + 0.55, 0]));
}
export function stoneLantern(color = '#FFC76B') { const c = '#B9B4C4'; return grp(put(rbox(0.5, 0.2, 0.5, c), 0, 0.1, 0), m('cyl', c, [0.12, 0.7, 0.12], [0, 0.55, 0]), put(rbox(0.5, 0.12, 0.5, c), 0, 0.95, 0), put(rbox(0.34, 0.34, 0.34, glowMat(color, 1.8), 0.05), 0, 1.18, 0), m('cone', c, [0.46, 0.3, 0.46], [0, 1.5, 0])); }
// A string of flags between two points (Vector3).
export function bunting(a, b, n = 9, sag = 0.7, cols = PALETTE) {
  const g = new THREE.Group(), tri = buntGeo || (buntGeo = (() => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3)); t.computeVertexNormals(); return t; })());
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, f = new THREE.Mesh(tri, mat(cols[(i * 5) % cols.length], 0.7, { side: THREE.DoubleSide }));
    f.position.lerpVectors(a, b, t); f.position.y -= Math.sin(t * Math.PI) * sag;
    f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2; f.castShadow = true; g.add(f);
  }
  return g;
}
let buntGeo = null;
// A string of glowing bulbs between two points.
export function lights(a, b, n = 10, sag = 0.6, cols = ['#FFD36B', '#FF9DB0', '#9BE7FF', '#B8FF9B']) {
  const g = new THREE.Group();
  for (let i = 0; i <= n; i++) { const t = i / n, o = m('sphere', glowMat(cols[i % cols.length], 1.8), [0.1, 0.12, 0.1]); o.position.lerpVectors(a, b, t); o.position.y -= Math.sin(t * Math.PI) * sag; o.castShadow = false; g.add(o); }
  return g;
}
export function flag(color = '#E8474C', h = 3) {
  const cloth = m('box', mat(color, 0.7), [0.9, 0.5, 0.03], [0.45, h - 0.3, 0]), piv = grp(cloth);
  const g = grp(m('cyl', '#EDE6D6', [0.045, h, 0.045], [0, h / 2, 0]), m('sphere', '#FFC83D', [0.09, 0.09, 0.09], [0, h + 0.05, 0]), piv);
  g.userData.tick = (t) => { piv.rotation.y = Math.sin(t * 2.2 + h) * 0.3; cloth.scale.y = 0.5 + Math.sin(t * 5) * 0.03; };
  return g;
}
export function balloons(n = 3, cols = PALETTE) {
  const g = new THREE.Group(), bs = [];
  for (let i = 0; i < n; i++) { const b = grp(m('sphere', mat(cols[(i * 5 + 1) % cols.length], 0.3), [0.3, 0.36, 0.3], [0, 0, 0]), m('cyl', '#FFFFFF', [0.008, 1.5, 0.008], [0, -1.1, 0])); b.position.set((i - (n - 1) / 2) * 0.42, 2.3 + (i % 2) * 0.3, (i % 3) * 0.12); g.add(b); bs.push(b); }
  g.userData.tick = (t) => bs.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.1; });
  return g;
}
export function campfire() {
  const fl = [m('cone', glowMat('#FF8A1A', 2.2), [0.3, 0.8, 0.3], [0, 0.5, 0]), m('cone', glowMat('#FFD23A', 2.6), [0.18, 0.55, 0.18], [0.05, 0.42, 0.04])];
  const g = grp(...fl), light = new THREE.PointLight('#FF9A3A', 14, 11, 1.6);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(m('cyl', '#7A4E2C', [0.08, 0.7, 0.08], [Math.sin(a) * 0.22, 0.14, Math.cos(a) * 0.22], [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1])); g.add(m('rock', flat('#8A8794'), [0.16, 0.13, 0.16], [Math.sin(a + 0.6) * 0.55, 0.08, Math.cos(a + 0.6) * 0.55])); }
  light.position.y = 0.9; g.add(light);
  g.userData.tick = (t) => { fl[0].scale.y = 0.8 + Math.sin(t * 13) * 0.12; fl[1].scale.y = 0.55 + Math.sin(t * 17 + 1) * 0.1; light.intensity = 13 + Math.sin(t * 11) * 2.5; };
  return g;
}

// ---------- tents, stalls, buildings ----------
export function tent(c1 = '#E8474C', c2 = '#FFF4DE', s = 1) {
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5 * s, 1.3 * s, 16, 1, true), matT('#FFFFFF', 'stripes', 1, 0.8, c1, c2)); roof.position.y = 1.85 * s; roof.castShadow = true;
  roof.material.side = THREE.DoubleSide;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.45 * s, 1.45 * s, 1.2 * s, 16, 1, true), matT('#FFFFFF', 'stripes', 1, 0.8, c2, c1)); wall.position.y = 0.6 * s; wall.castShadow = true; wall.material.side = THREE.DoubleSide;
  return grp(roof, wall, m('cyl', '#EDE6D6', [0.04 * s, 0.6 * s, 0.04 * s], [0, 2.7 * s, 0]), m('cone', mat(c1), [0.2 * s, 0.26 * s, 0.03 * s], [0.17 * s, 2.85 * s, 0], [0, 0, -1.57]));
}
const prismGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2);
// A triangular roof shape: w wide, h tall, len long (along z), sitting on y = 0.
export function prism(w, h, len, color, rough) { const o = new THREE.Mesh(prismGeo, typeof color === 'string' ? mat(color, rough) : color); o.scale.set(w / 1.732, h / 1.5, len); o.position.y = h / 3; o.castShadow = o.receiveShadow = true; return o; }
export function campTent(c = '#F58B2A', s = 1) { return grp(prism(1.9 * s, 1.3 * s, 2 * s, c, 0.8), m('box', '#3A2D52', [0.5 * s, 0.8 * s, 0.03], [0, 0.36 * s, 1.0 * s], [0, 0, 0])); }
export function stall(c1 = '#3FA9F5', c2 = '#FFF4DE', s = 1) {
  const g = grp(put(rbox(2.2 * s, 0.9 * s, 1.1 * s, matT('#C99A5B', 'planks', 0.5, 0.8)), 0, 0.45 * s, 0));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => g.add(m('cyl', '#EDE6D6', [0.05 * s, 2.2 * s, 0.05 * s], [x * 1.05 * s, 1.1 * s, z * 0.5 * s])));
  const roof = put(rbox(2.6 * s, 0.1 * s, 1.6 * s, matT('#FFFFFF', 'stripes', 1, 0.8, c1, c2), 0.04), 0, 2.3 * s, 0.1 * s); roof.rotation.x = 0.22; g.add(roof);
  return g;
}
export function hay(s = 1) { const o = cyl(0.55 * s, 0.55 * s, 1.0 * s, matT('#EFCB6B', 'speckle', 2, 0.95)); o.rotation.z = Math.PI / 2; o.position.y = 0.55 * s; return grp(o); }
export function barrel(s = 1, c = '#B9824F') { const g = grp(put(cyl(0.38 * s, 0.34 * s, 0.9 * s, matT(c, 'planks', 1, 0.8, undefined, undefined, 0.2)), 0, 0.45 * s, 0)); [0.2, 0.7].forEach((y) => g.add(put(cyl(0.4 * s, 0.4 * s, 0.07 * s, '#56627A', 24, 0.5), 0, y * s, 0))); return g; }
export function crate(s = 0.8, c = '#E2A458') { return put(rbox(s, s, s, matT(c, 'planks', 0.5, 0.8), s * 0.08), 0, s / 2, 0); }
export function sign(c = '#FFF4DE', h = 1.5) { return grp(m('cyl', '#A97848', [0.07, h, 0.07], [0, h / 2, 0]), put(rbox(1.1, 0.6, 0.1, c, 0.05), 0, h, 0.05)); }
export function house(c = '#F2E2C4', roof = '#E8474C', s = 1, lit = false) {
  const g = grp(put(rbox(2.4 * s, 1.8 * s, 2 * s, c, 0.1), 0, 0.9 * s, 0));
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.75 * s, 1.2 * s, 4), mat(roof, 0.75)); r.rotation.y = Math.PI / 4; r.scale.set(1.05, 1, 0.9); r.position.y = 2.35 * s; r.castShadow = true; g.add(r);
  g.add(m('box', '#7A5548', [0.5 * s, 0.95 * s, 0.05], [0, 0.48 * s, 1.0 * s]));
  [-0.75, 0.75].forEach((x) => g.add(m('box', lit ? glowMat('#FFD98A', 1.6) : mat('#9BD8F2', 0.3), [0.42 * s, 0.42 * s, 0.05], [x * s, 1.15 * s, 1.0 * s])));
  g.add(m('box', '#B48A5C', [0.3 * s, 0.7 * s, 0.3 * s], [0.6 * s, 2.6 * s, -0.3 * s]));
  return g;
}
export function barn(s = 1) {
  const g = grp(put(rbox(3 * s, 2 * s, 2.6 * s, matT('#D9483F', 'planks', 0.5, 0.85, undefined, undefined, 0.5), 0.08), 0, 1 * s, 0));
  const r = prism(3.3 * s, 1.3 * s, 2.8 * s, '#8A4A3A', 0.8); r.position.y += 2 * s; g.add(r);
  g.add(m('box', '#FFF4DE', [1.1 * s, 1.3 * s, 0.06], [0, 0.65 * s, 1.31 * s]), m('box', '#D9483F', [0.95 * s, 1.15 * s, 0.07], [0, 0.63 * s, 1.31 * s]), m('box', '#FFF4DE', [0.07, 1.5 * s, 0.08], [0, 0.63 * s, 1.32 * s], [0, 0, 0.7]), m('box', '#FFF4DE', [0.07, 1.5 * s, 0.08], [0, 0.63 * s, 1.32 * s], [0, 0, -0.7]));
  return g;
}
export function windmill(s = 1) {
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) { const b = grp(m('box', '#FFF4DE', [0.34 * s, 1.9 * s, 0.05], [0, 1.1 * s, 0]), m('box', '#A97848', [0.06, 2.1 * s, 0.07], [0, 1.05 * s, -0.03])); b.rotation.z = (i / 4) * Math.PI * 2; blades.add(b); }
  blades.position.set(0, 3.1 * s, 0.85 * s);
  const g = grp(put(cyl(0.65 * s, 1.0 * s, 3.2 * s, '#F2E2C4', 12), 0, 1.6 * s, 0), m('cone', '#E8474C', [0.85 * s, 0.9 * s, 0.85 * s], [0, 3.65 * s, 0]), m('box', '#7A5548', [0.4 * s, 0.8 * s, 0.05], [0, 0.4 * s, 0.98 * s]), blades);
  g.userData.tick = (t) => { blades.rotation.z = t * 0.7; };
  return g;
}
export function lighthouse(s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(put(cyl((0.75 - i * 0.07) * s, (0.82 - i * 0.07) * s, 1.0 * s, i % 2 ? '#FFFFFF' : '#E8474C', 16), 0, (0.5 + i) * s, 0));
  g.add(put(cyl(0.6 * s, 0.6 * s, 0.12 * s, '#3A2D52', 16), 0, 5.05 * s, 0), put(cyl(0.34 * s, 0.34 * s, 0.6 * s, glowMat('#FFE27A', 2.2), 12), 0, 5.4 * s, 0), m('cone', '#3A2D52', [0.5 * s, 0.5 * s, 0.5 * s], [0, 5.95 * s, 0]));
  return g;
}
export function tower(h = 5, r = 1.1, roof = '#4F6BEA', stone = '#CFCBD8') {
  const g = grp(put(cyl(r, r * 1.08, h, matT(stone, 'bricks', 1, 0.9, undefined, undefined, h / 3), 16), 0, h / 2, 0), put(cyl(r * 1.18, r * 1.18, 0.35, matT(stone, 'speckle', 1, 0.9), 16), 0, h, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(put(rbox(0.36, 0.4, 0.3, stone, 0.04), Math.sin(a) * r * 1.02, h + 0.35, Math.cos(a) * r * 1.02, a)); }
  g.add(m('cone', roof, [r * 0.95, h * 0.3, r * 0.95], [0, h + 0.15 + h * 0.15, 0]), m('box', glowMat('#FFD98A', 1.2), [0.26, 0.5, 0.05], [0, h * 0.62, r * 1.02]));
  const f = flag(roof === '#4F6BEA' ? '#FFC83D' : '#FFFFFF', 1.3); f.position.y = h + h * 0.3; g.add(f);
  return g;
}
export function wall(len, h = 2.2, stone = '#CFCBD8') {
  const g = grp(put(rbox(len, h, 0.7, matT(stone, 'bricks', len / 4, 0.9, undefined, undefined, h / 3), 0.05), 0, h / 2, 0));
  const n = Math.round(len / 0.9);
  for (let i = 0; i < n; i += 2) g.add(put(rbox(0.5, 0.4, 0.7, stone, 0.04), (i + 0.5 - n / 2) * (len / n), h + 0.2, 0));
  return g;
}
export function gate(w = 3.4, h = 3.4, c = '#D9483F') { // a painted wooden gateway
  return grp(m('cyl', c, [0.16, h, 0.16], [-w / 2, h / 2, 0]), m('cyl', c, [0.16, h, 0.16], [w / 2, h / 2, 0]), put(rbox(w + 1.4, 0.26, 0.4, c, 0.06), 0, h, 0), put(rbox(w + 0.5, 0.2, 0.3, c, 0.05), 0, h - 0.7, 0), put(rbox(w + 1.7, 0.14, 0.5, '#3A2D52', 0.05), 0, h + 0.2, 0));
}
export function arch(w, h = 3.4, c1 = '#2B2140', c2 = '#FFFFFF', post = '#E8474C') { // finish banner
  return grp(m('cyl', post, [0.13, h, 0.13], [-w / 2, h / 2, 0]), m('cyl', post, [0.13, h, 0.13], [w / 2, h / 2, 0]), put(rbox(w, 0.75, 0.1, matT('#FFFFFF', 'checker', w / 1.5, 0.7, c1, c2, 0.5), 0.03), 0, h - 0.4, 0), m('sphere', '#FFC83D', [0.2, 0.2, 0.2], [-w / 2, h + 0.1, 0]), m('sphere', '#FFC83D', [0.2, 0.2, 0.2], [w / 2, h + 0.1, 0]));
}
export function western(w = 3, h = 2.6, c = '#D9A86E', trim = '#8A5A3A') { // a wooden shop front
  const g = grp(put(rbox(w, h, 2, matT(c, 'planks', 0.5, 0.85, undefined, undefined, 0.6), 0.05), 0, h / 2, 0), put(rbox(w, 0.9, 0.2, matT(c, 'planks', 0.5, 0.85), 0.05), 0, h + 0.4, 0.9), put(rbox(w * 0.6, 0.5, 0.2, trim, 0.05), 0, h + 0.95, 0.9));
  g.add(put(rbox(w + 0.3, 0.1, 1.2, trim, 0.03), 0, h * 0.62, 1.5), m('cyl', trim, [0.06, h * 0.62, 0.06], [-w / 2, h * 0.31, 2]), m('cyl', trim, [0.06, h * 0.62, 0.06], [w / 2, h * 0.31, 2]));
  g.add(m('box', trim, [0.7, 1.2, 0.06], [0, 0.6, 1.02]), m('box', mat('#9BD8F2', 0.3), [0.55, 0.55, 0.06], [-w * 0.3, 1.0, 1.02]), m('box', mat('#9BD8F2', 0.3), [0.55, 0.55, 0.06], [w * 0.3, 1.0, 1.02]));
  return g;
}
export function mesa(s = 1, c = '#D98A55') { return grp(put(cyl(2.2 * s, 2.8 * s, 2.2 * s, flat(c), 7), 0, 1.1 * s, 0), put(cyl(1.5 * s, 1.9 * s, 1.4 * s, flat('#E3A06A'), 6), 0.3 * s, 2.9 * s, 0)); }
export function iceberg(s = 1, seed = 1) { const r = seeded(seed), g = new THREE.Group(); for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(G.rock, mat(i ? '#CFEFFF' : '#EFFAFF', 0.35, { flatShading: true })), k = s * (i ? 0.5 + r() * 0.3 : 1); o.scale.set(k * 1.2, k * (1.2 + r()), k * 1.1); o.position.set(i ? (r() - 0.5) * s * 2.4 : 0, k * 0.5, i ? (r() - 0.5) * s * 1.6 : 0); o.rotation.y = r() * 3; o.castShadow = true; g.add(o); } g.add(put(cyl(s * 2.1, s * 2.3, 0.3, mat('#E6F6FF', 0.4), 9), 0, 0.05, 0)); return g; }
export function igloo(s = 1) { const d = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), matT('#F2FAFF', 'bricks', 3, 0.7)); d.castShadow = d.receiveShadow = true; return grp(d, put(cyl(0.5 * s, 0.5 * s, 0.9 * s, '#EAF6FF', 14), 0, 0.3 * s, 1.2 * s).rotateX(Math.PI / 2), m('box', '#27355E', [0.5 * s, 0.6 * s, 0.05], [0, 0.3 * s, 1.67 * s])); }
export function snowman(s = 1) { return grp(m('sphere', '#FFFFFF', [0.5 * s, 0.45 * s, 0.5 * s], [0, 0.42 * s, 0]), m('sphere', '#FFFFFF', [0.36 * s, 0.34 * s, 0.36 * s], [0, 1.05 * s, 0]), m('sphere', '#FFFFFF', [0.26 * s, 0.26 * s, 0.26 * s], [0, 1.55 * s, 0]), m('cone', '#F58B2A', [0.05 * s, 0.26 * s, 0.05 * s], [0, 1.55 * s, 0.32 * s], [1.57, 0, 0]), m('sphere', '#2B2140', [0.035 * s, 0.035 * s, 0.03 * s], [-0.09 * s, 1.63 * s, 0.23 * s]), m('sphere', '#2B2140', [0.035 * s, 0.035 * s, 0.03 * s], [0.09 * s, 1.63 * s, 0.23 * s]), m('cyl', '#E8474C', [0.3 * s, 0.1 * s, 0.3 * s], [0, 1.33 * s, 0]), m('cyl', '#3A2D52', [0.2 * s, 0.3 * s, 0.2 * s], [0, 1.92 * s, 0]), m('cyl', '#3A2D52', [0.32 * s, 0.04 * s, 0.32 * s], [0, 1.78 * s, 0])); }
export function hauntedHouse(s = 1) {
  const c = '#2A2440', g = grp(put(rbox(2.6 * s, 3 * s, 2.2 * s, c, 0.05), 0, 1.5 * s, 0), put(rbox(1.2 * s, 4.4 * s, 1.2 * s, c, 0.05), 1.2 * s, 2.2 * s, 0.2 * s), m('cone', '#1B1730', [1.1 * s, 1.4 * s, 1.1 * s], [1.2 * s, 5.1 * s, 0.2 * s]));
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2 * s, 1.5 * s, 4), mat('#1B1730', 0.8)); r.rotation.y = Math.PI / 4; r.position.set(-0.2 * s, 3.75 * s, 0); g.add(r);
  [[-0.7, 1.9], [0.1, 1.9], [-0.7, 0.8], [1.2, 3.4], [1.2, 2.2]].forEach(([x, y], i) => g.add(m('box', glowMat(i % 2 ? '#FFB84A' : '#B8FF9B', 1.8), [0.36 * s, 0.5 * s, 0.05], [x * s, y * s, (x > 1 ? 0.81 : 1.11) * s])));
  return g;
}
export function ferris(r = 4) {
  const wheel = new THREE.Group(), cabs = [];
  [-0.35, 0.35].forEach((z) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 48), mat('#F2F2F7', 0.5)); t.position.z = z; wheel.add(t); });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    wheel.add(m('cyl', '#F2F2F7', [0.035, r, 0.035], [Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0], [0, 0, a + Math.PI / 2]));
    const cab = grp(put(rbox(0.7, 0.55, 0.6, PALETTE[(i * 5) % 12], 0.12), 0, -0.45, 0), m('sphere', glowMat('#FFE27A', 2), [0.09, 0.09, 0.09], [0, 0, 0.4]));
    cab.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); wheel.add(cab); cabs.push(cab);
  }
  wheel.position.y = r + 0.9;
  const g = grp(wheel, m('cyl', '#56627A', [0.12, r + 1.2, 0.12], [-r * 0.45, (r + 0.9) / 2, 0.6], [0, 0, -0.42]), m('cyl', '#56627A', [0.12, r + 1.2, 0.12], [r * 0.45, (r + 0.9) / 2, 0.6], [0, 0, 0.42]), m('sphere', glowMat('#FF9DB0', 1.6), [0.3, 0.3, 0.3], [0, r + 0.9, 0.45]));
  g.userData.tick = (t) => { wheel.rotation.z = t * 0.18; for (const c of cabs) c.rotation.z = -t * 0.18; };
  return g;
}
export function boat(c = '#E8474C', s = 1) { const g = grp(put(rbox(0.9 * s, 0.4 * s, 2.0 * s, '#FFF4DE', 0.18 * s), 0, 0.1 * s, 0), m('cyl', '#A97848', [0.04 * s, 1.9 * s, 0.04 * s], [0, 1.1 * s, 0]), m('cone', mat(c, 0.7), [0.75 * s, 1.5 * s, 0.03], [0.02, 1.25 * s, 0.35 * s], [0, 0, 0])); g.userData.tick = (t) => { g.rotation.z = Math.sin(t * 1.1 + g.position.x) * 0.06; g.position.y = SEA_Y + Math.sin(t * 1.3 + g.position.z) * 0.07; }; return g; }
export function buoy(i = 0) { const b = grp(m('sphere', i % 2 ? '#FF5A5F' : '#FFFFFF', [0.42, 0.42, 0.42]), m('cyl', '#2B2140', [0.05, 0.6, 0.05], [0, 0.5, 0]), m('sphere', glowMat('#FFD36B', 1.2), [0.12, 0.12, 0.12], [0, 0.85, 0])); b.userData.tick = (t) => { b.position.y = SEA_Y + 0.1 + Math.sin(t * 1.6 + i) * 0.1; b.rotation.z = Math.sin(t * 1.2 + i) * 0.12; }; return b; }
export function hotBalloon(c1 = '#E8474C', c2 = '#FFF4DE', s = 1) {
  const top = new THREE.Mesh(G.sphere, matT('#FFFFFF', 'stripes', 1, 0.7, c1, c2)); top.scale.set(2 * s, 2.3 * s, 2 * s); top.position.y = 3.4 * s;
  const g = grp(top, put(rbox(0.7 * s, 0.6 * s, 0.7 * s, '#B9824F', 0.08), 0, 0.3 * s, 0), m('cone', mat(c1, 0.7), [1.0 * s, 1.3 * s, 1.0 * s], [0, 1.55 * s, 0], [Math.PI, 0, 0]));
  const y0 = { v: null };
  g.userData.tick = (t) => { if (y0.v == null) y0.v = g.position.y; g.position.y = y0.v + Math.sin(t * 0.4 + c1.length) * 0.8; g.position.x += 0.004; };
  return g;
}
export function curtain(w, h, c = '#B8323A') { const g = new THREE.Group(), n = Math.round(w / 0.5); for (let i = 0; i < n; i++) g.add(m('cyl', mat(i % 2 ? c : '#D9483F', 0.9), [0.3, h, 0.24], [(i + 0.5 - n / 2) * (w / n), h / 2, (i % 2) * 0.08])); return g; }
// A lamp on a truss with a see-through beam.
export function spot(color = '#FFE27A', len = 9) {
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, len, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.04, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  beam.position.y = -len / 2;
  const head = grp(m('cyl', '#2B2140', [0.3, 0.5, 0.3], [0, 0.1, 0]), m('cyl', glowMat(color, 3), [0.26, 0.05, 0.26], [0, -0.17, 0]), beam);
  const g = grp(head);
  g.userData.head = head;
  return g;
}

// ---------- crowds ----------
const bodyGeo = new THREE.CapsuleGeometry(0.2, 0.22, 4, 10), SKIN = ['#FFE2C4', '#F3C9A0', '#D9A06E', '#A8754A', '#FFF4DE'];
// Little peg people at the given [x, y, z] spots. They bob, and jump when you call cheer().
export function crowd(spots, seed = 3) {
  const n = spots.length, r = seeded(seed), body = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), n), head = new THREE.InstancedMesh(G.sphere, new THREE.MeshStandardMaterial({ roughness: 0.7 }), n);
  const d = new THREE.Object3D(), col = new THREE.Color(), ph = spots.map(() => r() * 6.28);
  spots.forEach((s, i) => { body.setColorAt(i, col.set(PALETTE[Math.floor(r() * 12)])); head.setColorAt(i, col.set(SKIN[Math.floor(r() * 5)])); });
  let hype = 0, last = 0;
  const g = grp(body, head);
  body.frustumCulled = head.frustumCulled = false;
  g.userData.tick = (t) => {
    hype = Math.max(0, hype - (t - last) * 0.45); last = t;
    for (let i = 0; i < n; i++) {
      const s = spots[i], up = Math.abs(Math.sin(t * (2.2 + hype * 6) + ph[i])) * (0.04 + hype * 0.4);
      d.position.set(s[0], s[1] + 0.3 + up, s[2]); d.scale.setScalar(1); d.rotation.set(0, 0, Math.sin(t * 2 + ph[i]) * 0.06); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
      d.position.y += 0.4; d.scale.setScalar(0.17); d.updateMatrix(); head.setMatrixAt(i, d.matrix);
    }
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  };
  g.userData.cheer = (k = 1) => { hype = Math.max(hype, k); };
  return g;
}
// Stepped seats, full of people. Faces +z. Returns a group; call .userData.cheer().
export function stand(w, rows = 4, c = '#56627A', seed = 5) {
  const g = new THREE.Group(), spots = [], r = seeded(seed);
  for (let j = 0; j < rows; j++) {
    g.add(put(rbox(w, 0.5, 0.8, j % 2 ? c : '#6B7791', 0.05), 0, 0.25 + j * 0.5, -j * 0.8));
    for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.52) if (r() < 0.86) spots.push([x + (r() - 0.5) * 0.1, 0.5 + j * 0.5, -j * 0.8]);
  }
  g.add(put(rbox(w, rows * 0.5 + 1.3, 0.3, '#3A4158', 0.05), 0, (rows * 0.5 + 1.3) / 2, -rows * 0.8 + 0.15));
  const cr = crowd(spots, seed);
  g.add(cr);
  g.userData.tick = cr.userData.tick; g.userData.cheer = cr.userData.cheer;
  cr.userData.tick = null;
  return g;
}
export function floodlight(h = 7) { const g = grp(m('cyl', '#56627A', [0.14, h, 0.14], [0, h / 2, 0]), put(rbox(1.6, 0.9, 0.25, '#3A4158', 0.05), 0, h, 0)); for (let i = 0; i < 6; i++) g.add(m('sphere', glowMat('#FFF6D9', 3), [0.17, 0.17, 0.08], [(i % 3 - 1) * 0.45, h + (i < 3 ? 0.2 : -0.2), 0.14])); return g; }

// ---------- giant art supplies (the desk) ----------
export function pencil(len = 6, c = '#F6C624') { const g = grp(put(cyl(0.3, 0.3, len, c, 6), 0, 0, 0), put(cyl(0.01, 0.3, 0.7, '#F3D9B0', 6), 0, len / 2 + 0.35, 0), put(cyl(0.01, 0.1, 0.24, '#2B2140', 6), 0, len / 2 + 0.6, 0), put(cyl(0.31, 0.31, 0.4, '#C9CED9', 12, 0.3), 0, -len / 2 - 0.2, 0), put(cyl(0.29, 0.29, 0.5, '#FF9DB0', 12), 0, -len / 2 - 0.6, 0)); g.rotation.z = Math.PI / 2; return grp(g); }
export function brush(len = 6, c = '#E8474C', tip = '#3FA9F5') { const g = grp(put(cyl(0.16, 0.24, len, c, 12, 0.4), 0, 0, 0), put(cyl(0.26, 0.24, 0.8, '#C9CED9', 12, 0.3), 0, len / 2 + 0.4, 0), m('sphere', tip, [0.3, 0.75, 0.3], [0, len / 2 + 1.3, 0])); g.rotation.z = Math.PI / 2; return grp(g); }
export function paintTube(c = '#E8474C', s = 1) { const g = grp(put(rbox(1.1 * s, 2.4 * s, 0.55 * s, '#F2F2F7', 0.2 * s, 0.35), 0, 0, 0), put(rbox(1.12 * s, 0.9 * s, 0.57 * s, c, 0.1 * s, 0.5), 0, 0.1 * s, 0), put(cyl(0.2 * s, 0.3 * s, 0.4 * s, '#F2F2F7', 12, 0.35), 0, 1.35 * s, 0), put(cyl(0.24 * s, 0.24 * s, 0.4 * s, c, 12), 0, 1.7 * s, 0)); g.rotation.z = Math.PI / 2; return grp(g); }
export function jar(c = '#3FA9F5', s = 1) { return grp(put(cyl(0.9 * s, 0.8 * s, 2 * s, mat('#DDF2FF', 0.1, { transparent: true, opacity: 0.4 }), 20), 0, 1 * s, 0), put(cyl(0.8 * s, 0.72 * s, 1.3 * s, mat(c, 0.2), 20), 0, 0.7 * s, 0)); }
export function waterfall(w = 3, h = 7) {
  const t = tex('stripes', '#BFEFFF', '#FFFFFF').clone(); t.repeat.set(w / 2, 1); t.needsUpdate = true; t.rotation = 0;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, emissive: '#9FDFFF', emissiveIntensity: 0.25 })); sheet.position.y = h / 2;
  const g = grp(sheet, m('sphere', '#FFFFFF', [w * 0.6, 0.35, 0.7], [0, 0.1, 0.3]), m('sphere', '#FFFFFF', [w * 0.35, 0.3, 0.5], [w * 0.2, 0.15, 0.6]));
  g.userData.tick = (tt) => { t.offset.x = Math.sin(tt * 3) * 0.02; sheet.scale.x = 1 + Math.sin(tt * 9) * 0.01; g.children[1].scale.x = w * (0.6 + Math.sin(tt * 4) * 0.05); };
  return g;
}
export function bat(i = 0, r = 9, h = 6) {
  const w = [-1, 1].map((k) => { const p = new THREE.Group(); p.add(m('box', '#1B1730', [0.5, 0.03, 0.28], [k * 0.25, 0, 0])); return p; });
  const g = grp(m('sphere', '#1B1730', [0.12, 0.1, 0.16]), ...w);
  g.userData.tick = (t) => { const a = t * 0.5 + i * 2.1; g.position.set(Math.cos(a) * (r + Math.sin(a * 2) * 2), h + Math.sin(a * 3 + i) * 1.2, Math.sin(a) * r * 0.7 - 4); g.rotation.y = -a; w[0].rotation.z = Math.sin(t * 14 + i) * 0.7; w[1].rotation.z = -Math.sin(t * 14 + i) * 0.7; };
  return g;
}
