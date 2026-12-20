// The places: one for the lobby and one for every game. Each returns a set; call set.run(t) every frame.
import { THREE, PALETTE, G, m, mat, matT, glowMat, SEA_Y } from './world.js';
import * as E from './env.js';
const { makeSet, outline, land, patch, disc, ringFlat, put, rbox, cyl, seeded } = E;

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const GRASS = () => matT('#86CF63', 'speckle', 1, 0.95), SAND = () => matT('#F3DFA2', 'sand', 1, 0.95), DIRT = () => matT('#DDB57E', 'speckle', 1, 0.95), SNOW = () => matT('#F6FBFF', 'speckle', 1, 0.85);
function start(ctx, mood, sh = 15, over) { ctx.world.mood(mood, over); ctx.world.shadow(sh); return makeSet(ctx.stage); }
// Things placed round the back and sides of an arena. Angle 0 is straight behind it.
function arc(S, n, r0, r1, spread, fn, seed = 1, y = 0) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * spread + (r() - 0.5) * 0.14, d = r0 + r() * (r1 - r0), o = fn(i, r);
    if (o) S.add(o, Math.sin(a) * d, y, -Math.cos(a) * d, r() * 6.28);
  }
}
// Small islands and sailing boats far away.
function far(S, o = {}) {
  const r = seeded(o.seed || 2);
  [[-27, -27, 5], [25, -33, 6], [-5, -48, 4.5], [44, -20, 4.2], [-46, -14, 4.6]].forEach(([x, z, s], i) => {
    S.add(land(outline('blob', s, s * 0.8, { seed: i + 2, n: 22 }), { top: o.top, side: o.side, th: 0.4, y: -1.7 }), x, 0, z);
    for (let k = 0; k < 3; k++) S.add((o.tree || (k % 2 ? E.pine : E.tree))(1.1 + r() * 0.6), x + (k - 1) * s * 0.42, -1.7, z + (r() - 0.5) * s * 0.5, r() * 6);
    if (o.lit) S.add(E.house('#3A3F6E', '#27294E', 0.9, true), x - s * 0.1, -1.7, z + s * 0.2, 0.3);
  });
  if (o.boats !== false) [[-16, -21, '#E8474C'], [18, -25, '#3FA9F5'], [33, -11, '#F6C624']].forEach(([x, z, c]) => S.add(E.boat(c, 1.5), x, SEA_Y, z, r() * 6));
}
// A round clearing with a fence on an island that is bigger than the screen.
function isle(S, R, o = {}) {
  S.add(land(outline('blob', R + 7, R + 5.2, { seed: o.seed || 4, wob: 0.07 }), { top: o.top || GRASS(), side: o.side, rock: o.rock }));
  S.add(disc(R, o.floor || DIRT(), 0.012));
  if (o.edge) S.add(ringFlat(R - 0.28, R, o.edge, 0.02));
  if (o.fence) S.add(E.fenceRing(R + 0.05, o.fence, o.fenceColor));
}

// ---------------------------------------------------------------- lobby
export function lobby(stage) {
  const S = makeSet(stage), r = seeded(9);
  S.add(land(outline('blob', 14.2, 12.2, { seed: 3, wob: 0.07 }), { top: SAND(), y: -0.45, side: '#E3C48A' }));
  S.add(land(outline('blob', 11.5, 10, { seed: 5, wob: 0.06 }), { step: 0.1, foam: false, side: null }));
  S.add(disc(4.4, matT('#F6E2B5', 'cobble', 1.3, 0.85)));
  S.add(ringFlat(4.4, 4.75, '#FF8A5B')); S.add(ringFlat(1.25, 1.55, '#FFC83D'));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; S.add(disc(0.5, mat(PALETTE[i], 0.7), 0.02, 24), Math.sin(a) * 5.6, 0.02, Math.cos(a) * 5.6); S.add(ringFlat(0.5, 0.58, '#FFFFFF', 0.022), Math.sin(a) * 5.6, 0.022, Math.cos(a) * 5.6); }
  [[-8.4, -3.4, 1.5, 0], [-6.4, -6.6, 1.3, 1], [-3.2, -8.3, 1.6, 0], [0.4, -8.9, 1.25, 1], [3.8, -8.1, 1.6, 0], [8.6, -2.8, 1.5, 0], [-9.6, 0.8, 1.15, 1], [9.4, 1.2, 1.2, 1], [-1.4, -9.2, 1.1, 2]]
    .forEach(([x, z, s, k]) => S.add([E.tree, E.pine, E.cherry][k](s), x, 0, z, x));
  S.add(E.tent('#E8474C', '#FFF4DE', 1.15), 6.9, 0, -6.1, 0.4);
  S.add(E.stall('#3FA9F5', '#FFF4DE'), -7.2, 0, 3.6, 1.1); S.add(E.balloons(4), -8.1, 0, 4.4);
  const posts = [[-6.6, 2.2], [-4.6, -5], [4.6, -5], [6.8, 2.2]].map(([x, z], i) => { S.add(E.lantern(['#FFD36B', '#FF9DB0', '#9BE7FF', '#FFD36B'][i], 2.5), x, 0, z); return V3(x, 2.85, z); });
  for (let i = 0; i < 3; i++) { S.add(E.bunting(posts[i], posts[i + 1], i === 1 ? 15 : 10, i === 1 ? 0.9 : 0.6)); }
  S.add(E.lights(V3(-6.6, 2.7, 2.2), V3(-9.2, 3.2, -3.2), 8, 0.5)); S.add(E.lights(V3(6.8, 2.7, 2.2), V3(8.8, 3.3, -2.6), 8, 0.5));
  [[7.2, -0.6, 0.95, '#E2A458'], [8.0, 0.3, 0.8, '#F07C6C']].forEach(([x, z, s, c]) => S.add(E.crate(s, c), x, 0, z, x)); S.add(E.crate(0.7, '#5BB8E8'), 7.5, 0.93, -0.4, 0.5); S.add(E.barrel(1), 8.3, 0, -1.3);
  S.add(E.flowers(46, [19, 17], 3)); S.add(E.tufts(30, [20, 18], 5));
  [[-9.9, 3.9, 1], [3.2, 8.6, 0.8], [9.8, -5.2, 1.2]].forEach(([x, z, s], i) => S.add(E.rock(s, '#B9BFCC', i + 1), x, 0, z));
  [[-4.8, -7.4], [6.2, 5.6], [-8.8, -1.2], [2.2, -9.3]].forEach(([x, z]) => S.add(E.bush(1), x, 0, z, x));
  S.add(E.palm(1.5, 0.3), -11.6, -0.45, 5.2, 0.6); S.add(E.palm(1.3, 0.22), 11.4, -0.45, 5.6, 2.4); S.add(E.palm(1.2, 0.3), 10.4, -0.45, -7.6, 1);
  // a little jetty with a boat
  S.add(put(rbox(1.7, 0.16, 5.4, matT('#C99A5B', 'planks', 0.5, 0.8), 0.04), 0, 0, 0), 5.3, -0.62, 12.6, -0.25);
  [[4.9, 14.9], [6.7, 14.5], [4.2, 12.2], [6.0, 11.8]].forEach(([x, z]) => S.add(m('cyl', '#A97848', [0.11, 2.6, 0.11], [0, 0, 0]), x, -1.7, z));
  S.add(E.boat('#F26FAE', 1.2), 8.4, SEA_Y, 14.6, 0.5);
  S.add(E.hotBalloon('#E8474C', '#FFF4DE', 1.7), -34, 9, -52); S.add(E.hotBalloon('#4F6BEA', '#F6C624', 1.4), 20, 13, -64); S.add(E.hotBalloon('#2FA866', '#FFFFFF', 1.2), 46, 7, -40);
  for (let i = 0; i < 6; i++) S.add(E.buoy(i), Math.cos(i * 1.1 + 0.4) * 19, SEA_Y, Math.sin(i * 1.1 + 0.4) * 16 + 2);
  far(S);
  return S;
}

// ---------------------------------------------------------------- last one standing
export function tiledrop(ctx, AR) {
  const S = start(ctx, 'lava', AR + 4, { motes: 'ember' });
  arc(S, 15, AR + 6, AR + 11, 2.5, (i, r) => E.spire(5 + r() * 6, i % 3 ? '#3A2630' : '#4A3038', i + 1), 4, SEA_Y - 0.5);
  arc(S, 9, AR + 13, AR + 20, 2.3, (i, r) => E.spire(10 + r() * 8, '#2A1A22', i + 20), 7, SEA_Y - 1);
  [[-1, -1], [1, -1], [-1, 0.75], [1, 0.75]].forEach(([sx, sz], i) => { // fire bowls on pillars
    const x = sx * (AR + 3.2), z = sz * (AR + 1.6);
    S.add(cyl(0.7, 0.95, 4.4, matT('#5A4450', 'bricks', 1, 0.9, undefined, undefined, 1.5), 8), x, SEA_Y + 2.1, z);
    S.add(cyl(1.0, 0.6, 0.5, '#3A2630', 12), x, SEA_Y + 4.5, z);
    const f = m('cone', glowMat('#FF8A1A', 2.4), [0.55, 1.2, 0.55]), f2 = m('cone', glowMat('#FFD23A', 2.8), [0.3, 0.8, 0.3]);
    S.add(f, x, SEA_Y + 5.2, z); S.add(f2, x + 0.1, SEA_Y + 5.05, z);
    S.tick((t) => { f.scale.y = 1.2 + Math.sin(t * 12 + i) * 0.2; f2.scale.y = 0.8 + Math.sin(t * 16 + i * 2) * 0.16; });
  });
  for (let i = 0; i < 9; i++) { const a = i * 2.3, d = AR + 2.5 + (i % 3) * 2.2; S.add(cyl(1.1 + (i % 3) * 0.5, 1.3 + (i % 3) * 0.5, 0.5, mat('#2A1A22', 0.9, { flatShading: true }), 7), Math.sin(a) * d, SEA_Y + 0.12, Math.cos(a) * d * 0.9, a); }
  return S;
}

export function sumo(ctx, R0) {
  const S = start(ctx, 'sunset', R0 + 4, { motes: 'petal' });
  // rocky islets with blossom trees, a gateway and stone lanterns
  [[-R0 - 7.5, -R0 - 3, 5.2, 1], [R0 + 8, -R0 - 4.5, 5.8, 2], [0, -R0 - 13, 6.5, 3]].forEach(([x, z, s, k]) => {
    S.add(land(outline('blob', s, s * 0.75, { seed: k + 5, n: 26 }), { y: -1.0, th: 0.45, side: '#B9A59A', rock: '#8E7F8A', top: matT('#9AD07A', 'speckle', 1, 0.95) }), x, 0, z);
    S.add(E.cherry(1.6), x - s * 0.35, -1, z - s * 0.1, k); S.add(E.cherry(1.2), x + s * 0.4, -1, z + s * 0.15, k * 2);
    S.add(E.stoneLantern(), x + s * 0.05, -1, z + s * 0.42); S.add(E.rock(0.9, '#A79AA8', k), x - s * 0.55, -1, z + s * 0.3);
  });
  S.add(E.gate(3.6, 3.8), 0, -1, -R0 - 12.2);
  const lamps = [];
  for (let i = 0; i < 14; i++) { const a = i * 2.4 + 0.5, d = R0 + 3.5 + (i % 4) * 2.6; const l = E.rbox(0.42, 0.42, 0.42, glowMat(['#FFC76B', '#FF9D7A', '#FFE7A0'][i % 3], 1.9), 0.08); S.add(l, Math.sin(a) * d, SEA_Y + 0.2, Math.cos(a) * d * 0.85 - 2); lamps.push(l); }
  S.tick((t) => lamps.forEach((l, i) => { l.position.y = SEA_Y + 0.2 + Math.sin(t * 1.4 + i) * 0.05; l.rotation.y = t * 0.2 + i; }));
  far(S, { tree: E.cherry, seed: 4 });
  return S;
}

export function beam(ctx, R) {
  const S = start(ctx, 'night', R + 4);
  // the top of a lighthouse: a stone deck on a striped tower
  S.add(cyl(R, R * 0.94, 0.7, matT('#B9BFD2', 'speckle', 1, 0.9), 64), 0, -0.35, 0);
  S.add(disc(R - 0.15, matT('#D9DDEA', 'cobble', 1.2, 0.85), 0.006)); S.add(ringFlat(R - 0.5, R - 0.15, '#7F88A8', 0.012)); S.add(ringFlat(R * 0.55, R * 0.55 + 0.18, '#AEB6CF', 0.012));
  S.add(cyl(R * 0.62, R * 0.72, 5.2, matT('#FFFFFF', 'stripes', 1, 0.8, '#E8474C', '#F6F1E6'), 40), 0, -3.3, 0);
  S.add(cyl(R * 0.75, R * 0.62, 0.5, '#3A4158', 40), 0, -0.9, 0);
  arc(S, 9, R * 0.85, R * 1.35, 3.1, (i) => E.rock(1.4 + (i % 3) * 0.6, '#59607A', i + 3), 2, SEA_Y - 0.2);
  for (let i = 0; i < 9; i++) S.add(E.buoy(i), Math.cos(i * 0.7) * (R + 6 + (i % 3) * 2), SEA_Y, Math.sin(i * 0.7) * (R + 5));
  far(S, { lit: true, top: matT('#3E7A6A', 'speckle', 1, 0.95), tree: E.darkTree });
  return S;
}

export function potato(ctx, R) {
  const S = start(ctx, 'dusk', R + 5, { motes: 'firefly' });
  isle(S, R, { fence: 'log', top: matT('#6FB864', 'speckle', 1, 0.95), floor: matT('#D2A878', 'speckle', 1, 0.95), edge: '#B98A5C' });
  S.add(E.campfire(), -R - 2.2, 0, -R * 0.45);
  [[-R - 3.6, -R * 0.45 - 2.4, '#F58B2A', 0.6], [-R - 4.6, -R * 0.45 + 1.2, '#3FA9F5', 1.3], [R + 2.6, -R * 0.6, '#E8474C', -0.7]].forEach(([x, z, c, ry]) => S.add(E.campTent(c, 1.15), x, 0, z, ry));
  arc(S, 11, R + 2.2, R + 5.2, 1.45, (i) => (i % 3 ? E.pine(1.5 + (i % 2) * 0.5) : E.tree(1.5)), 6);
  const ps = [[-R - 1.2, 2.4], [-R * 0.6, -R - 1.4], [R * 0.6, -R - 1.4], [R + 1.2, 2.4]].map(([x, z], i) => { S.add(E.lantern(['#FFD36B', '#FF9DB0', '#9BE7FF', '#FFD36B'][i], 2.6), x, 0, z); return V3(x, 2.9, z); });
  for (let i = 0; i < 3; i++) S.add(E.lights(ps[i], ps[i + 1], 12, 0.8));
  [[-R - 1.2, -R * 0.45 + 1.5, 0.5], [-R - 1.6, -R * 0.45 - 1.3, 2]].forEach(([x, z, ry]) => S.add(put(cyl(0.22, 0.22, 1.4, '#A97848', 12), 0, 0.22, 0).rotateZ(Math.PI / 2), x, 0.22, z, ry));
  S.add(E.flowers(30, [R * 2 + 10, R * 2 + 6], 2)); S.add(E.tufts(24, [R * 2 + 11, R * 2 + 7], 3, '#5FAE5A'));
  far(S, { tree: E.pine });
  return S;
}

export function rain(ctx, R) {
  const S = start(ctx, 'day', R + 5);
  isle(S, R, { top: SAND(), side: '#E3C48A', rock: '#C9A873', fence: 'rope', floor: matT('#EBCF8A', 'sand', 1, 0.95), edge: '#D9B46E', seed: 7 });
  arc(S, 7, R + 1.4, R + 3.4, 1.9, (i) => E.palm(1.7 + (i % 3) * 0.3, 0.32), 3);
  [[-R - 3, 1.5, '#E8474C'], [R + 3.2, 0.5, '#3FA9F5'], [R + 1.5, -R - 1.5, '#F6C624']].forEach(([x, z, c], i) => { // sun shades and towels
    S.add(m('cyl', '#EDE6D6', [0.05, 2.2, 0.05], [0, 1.1, 0]), x, 0, z);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 14, 1, true), matT('#FFFFFF', 'stripes', 1, 0.8, c, '#FFF4DE')); top.material.side = THREE.DoubleSide; top.castShadow = true; S.add(top, x, 2.3, z);
    S.add(put(rbox(0.9, 0.05, 1.9, PALETTE[(i * 4 + 5) % 12], 0.02), 0, 0, 0), x + 0.9, 0.04, z + 0.4, 0.4 + i);
  });
  [['#F26FAE', -R - 1.6, -R * 0.4, 0.3], ['#1FB8AC', -R - 2.1, -R * 0.4 - 0.5, 0.15]].forEach(([c, x, z, lean]) => { const b = m('sphere', mat(c, 0.35), [0.34, 1.3, 0.08]); b.rotation.z = lean; S.add(b, x, 1.2, z, 0.4); });
  S.add(E.house('#FFE7BA', '#3FA9F5', 0.9), -R * 0.2, 0, -R - 3.2, 0.2);
  [[R + 4, 3.5, 1], [-R - 4.4, -2.5, 0.8], [R * 0.5, R + 3.4, 0.7]].forEach(([x, z, s], i) => S.add(E.rock(s, '#B9AFA0', i + 4), x, 0, z));
  S.add(E.crate(0.8, '#E2A458'), R + 2.2, 0, 3.2, 0.5); S.add(E.barrel(), R + 3.2, 0, 2.6);
  far(S, { tree: (h) => E.palm(h, 0.2), top: SAND() });
  return S;
}

export function pads(ctx, R) {
  const S = start(ctx, 'morning', R + 5);
  S.add(land(outline('blob', R + 7, R + 5.2, { seed: 6, wob: 0.06 })));
  // a big garden pool with a stone edge
  S.add(disc(R, mat('#5FD3E0', 0.12), 0.012)); S.add(ringFlat(R * 0.55, R * 0.55 + 0.12, '#8FE5EE', 0.016)); S.add(ringFlat(R * 0.25, R * 0.25 + 0.1, '#8FE5EE', 0.016));
  S.add(E.fenceRing(R + 0.1, 'stone', '#E6E1D6'));
  arc(S, 9, R + 2.2, R + 4.8, 1.55, (i) => (i % 3 === 1 ? E.cherry(1.5) : E.tree(1.4 + (i % 2) * 0.4)), 8);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; if (Math.cos(a) > 0.82) continue; S.add(E.bush(0.9 + (i % 2) * 0.2, i % 2 ? ['#4DB873', '#6BCB86'] : ['#58BF7C', '#86D99A']), Math.sin(a) * (R + 1.5), 0, -Math.cos(a) * (R + 1.5), a); }
  [[-R - 1.2, 3], [R + 1.2, 3], [-R * 0.75, -R - 0.9], [R * 0.75, -R - 0.9]].forEach(([x, z], i) => S.add(E.lantern(i % 2 ? '#FFD36B' : '#FFF1C4', 2.3), x, 0, z));
  [[-R - 2.6, -0.5, 1.57], [R + 2.6, -0.5, -1.57]].forEach(([x, z, ry]) => { const b = E.rbox(1.8, 0.14, 0.6, matT('#C99A5B', 'planks', 0.4, 0.8), 0.04); S.add(b, x, 0.5, z, ry); S.add(E.rbox(1.8, 0.5, 0.1, '#C99A5B', 0.04), x - Math.sign(x) * -0.32, 0.85, z, ry); [-0.7, 0.7].forEach((k) => S.add(m('box', '#7A5548', [0.1, 0.5, 0.5]), x, 0.25, z + k)); });
  S.add(E.flowers(70, [R * 2 + 11, R * 2 + 8], 4)); S.add(E.tufts(20, [R * 2 + 11, R * 2 + 8], 6));
  for (let i = 0; i < 4; i++) S.add(E.reeds(5, 1), Math.sin(i * 1.7 + 2.4) * (R + 0.7), 0, Math.cos(i * 1.7 + 2.4) * (R + 0.7));
  far(S);
  return S;
}

let auroraTex = null;
export function colour(ctx, hw, hd) {
  const S = start(ctx, 'studio', hw + 4, { motes: 'dust' });
  const cols = ['#FF5A8A', '#5AC8FF', '#FFD23A', '#8AFF9B'];
  // a game-show studio: light rigs, glowing rings in the pit, the audience in the dark
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const x = sx * (hw + 2.6), z = sz * (hd + 2.2);
    S.add(cyl(0.16, 0.16, 12, '#2B2140', 8), x, 2.5, z);
    const sp = E.spot(cols[i], 12); S.add(sp, x - sx * 0.5, 8.3, z - sz * 0.4);
    sp.userData.head.rotation.set(sz * 0.42, 0, sx * 0.5);
    S.tick((t) => { sp.userData.head.rotation.z = sx * (0.5 + Math.sin(t * 0.7 + i) * 0.16); });
  });
  S.add(rbox(hw * 2 + 6, 0.2, 0.2, '#2B2140', 0.05), 0, 8.5, -hd - 2.2); S.add(E.lights(V3(-hw - 2.6, 8.3, -hd - 2.2), V3(hw + 2.6, 8.3, -hd - 2.2), 22, 0.01, cols));
  [1.15, 1.6, 2.1].forEach((k, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(hw * k, 0.09, 8, 80), glowMat(cols[i], 2.2)); t.rotation.x = Math.PI / 2; t.scale.y = (hd / hw) * 1.1; S.add(t, 0, SEA_Y + 0.15, 0); });
  S.add(E.stand(hw * 2 + 8, 4, '#2E2A52', 4), 0, SEA_Y, -hd - 5.5);
  const L = E.stand(hd * 2 + 6, 3, '#2E2A52', 6), R = E.stand(hd * 2 + 6, 3, '#2E2A52', 8);
  S.add(L, -hw - 6.5, SEA_Y, 0, Math.PI / 2); S.add(R, hw + 6.5, SEA_Y, 0, -Math.PI / 2);
  // a frame with a glowing sign behind
  S.add(rbox(hw * 1.5, 2.6, 0.3, '#1B1730', 0.1), 0, 5.2, -hd - 8.6); S.add(rbox(hw * 1.5 - 0.5, 2.1, 0.1, glowMat('#6B5CFF', 0.9), 0.08), 0, 5.2, -hd - 8.42);
  for (let i = 0; i < 5; i++) S.add(m('sphere', glowMat(cols[i % 4], 2.2), [0.5, 0.5, 0.12]), (i - 2) * hw * 0.27, 5.2, -hd - 8.32);
  return S;
}

export function ice(ctx, half) {
  const S = start(ctx, 'arctic', half + 4, { motes: 'snow' });
  arc(S, 8, half + 6, half + 11, 2.2, (i, r) => E.iceberg(1.6 + r() * 1.8, i + 1), 3, SEA_Y);
  arc(S, 6, half + 15, half + 26, 2, (i, r) => E.iceberg(3.5 + r() * 3, i + 11), 5, SEA_Y);
  for (let i = 0; i < 12; i++) { const a = i * 1.9 + 0.3, d = half + 3 + (i % 4) * 2.4; S.add(cyl(1 + (i % 3) * 0.6, 1.1 + (i % 3) * 0.6, 0.34, mat('#E6F6FF', 0.35, { flatShading: true }), 7), Math.sin(a) * d, SEA_Y + 0.1, Math.cos(a) * d * 0.9, a); }
  // a camp on a big floe
  const cx = -half - 7.5, cz = -half - 2.5;
  S.add(land(outline('blob', 4.6, 3.8, { seed: 8, n: 24 }), { y: -2.2, th: 0.5, top: SNOW(), side: '#CFEAFA', rock: '#A8D4EE' }), cx, 0, cz);
  S.add(E.igloo(1.1), cx - 0.6, -2.2, cz - 0.4, 0.5); S.add(E.flag('#E8474C', 2.6), cx + 2, -2.2, cz + 0.8); S.add(E.snowman(0.9), cx + 1.6, -2.2, cz - 1.4, 0.6); S.add(E.lantern('#FFD98A', 1.5), cx - 2.6, -2.2, cz + 1.2);
  S.add(land(outline('blob', 4, 3.2, { seed: 12, n: 24 }), { y: -2.2, th: 0.5, top: SNOW(), side: '#CFEAFA', rock: '#A8D4EE' }), half + 8, 0, -half - 4);
  for (let k = 0; k < 4; k++) S.add(E.pine(1.4 + (k % 2) * 0.5, true, ['#2E7A72', '#3A8E84', '#4AA398']), half + 6.5 + k * 1.1, -2.2, -half - 4.5 + (k % 2) * 1.3);
  // northern lights
  if (!auroraTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); auroraTex = new THREE.CanvasTexture(c); }
  ['#5CFFB0', '#5CD6FF', '#B48CFF'].forEach((c, i) => {
    const geo = new THREE.PlaneGeometry(90, 14, 40, 1), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 0.12 + i * 2) * 6);
    const a = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: auroraTex, color: c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    S.add(a, (i - 1) * 14, 24 + i * 5, -70 - i * 12); a.rotation.x = 0.2;
    S.tick((t) => { a.material.opacity = 0.32 + 0.2 * Math.sin(t * 0.5 + i * 2); a.position.x = (i - 1) * 14 + Math.sin(t * 0.13 + i) * 6; });
  });
  return S;
}

export function wobble(ctx, R) {
  const S = start(ctx, 'circus', R + 4, { motes: 'dust' });
  // the wobbling plate: built in its own group so the game can tip it
  const d = new THREE.Group();
  d.add(put(cyl(R, R * 0.93, 0.6, '#E8474C', 64), 0, -0.3, 0), disc(R - 0.12, matT('#FFE7BA', 'planks', 0.8, 0.8), 0.006));
  [[R - 0.12, R - 0.55, '#FFFFFF'], [R * 0.72, R * 0.72 - 0.3, '#3FA9F5'], [R * 0.42, R * 0.42 - 0.3, '#F6C624'], [0.9, 0, '#E8474C']].forEach(([a, b, c]) => d.add(ringFlat(b, a, c, 0.012)));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const st = new THREE.Mesh(E_star(), mat('#FFFFFF', 0.6)); st.rotation.x = -Math.PI / 2; st.scale.setScalar(0.28); st.position.set(Math.sin(a) * R * 0.57, 0.02, Math.cos(a) * R * 0.57); d.add(st); }
  d.add(put(cyl(0.5, 1.2, 0.8, '#3A2D52', 20), 0, -0.9, 0));
  ctx.stage.add(d); S.deck = d;
  const ball = new THREE.Mesh(G.sphere, matT('#FFFFFF', 'stripes', 1, 0.5, '#3FA9F5', '#FFF4DE')); ball.scale.setScalar(1.25); ball.castShadow = true; S.add(ball, 0, -2.0, 0);
  S.add(cyl(2.2, 2.6, 0.5, matT('#FFFFFF', 'stripes', 2, 0.7, '#E8474C', '#F6C624'), 32), 0, SEA_Y + 0.25, 0);
  // the big top: ring kerb, seats full of people, striped canvas, lights
  const kerb = new THREE.Mesh(new THREE.TorusGeometry(R + 5, 0.34, 10, 80), matT('#FFFFFF', 'stripes', 6, 0.7, '#E8474C', '#FFF4DE')); kerb.rotation.x = Math.PI / 2; S.add(kerb, 0, SEA_Y + 0.2, 0);
  const stands = [[0, -R - 9, 0, R * 2 + 12], [-R - 9.5, -1, Math.PI / 2, R * 2 + 6], [R + 9.5, -1, -Math.PI / 2, R * 2 + 6]].map(([x, z, ry, w], i) => S.add(E.stand(w, 5, '#7A2A3A', i + 2), x, SEA_Y, z, ry));
  S.cheer = (k) => stands.forEach((s) => s.userData.cheer(k));
  const wallM = matT('#FFFFFF', 'stripes', 7, 0.9, '#C2362E', '#F6E7C6', 1); wallM.side = THREE.BackSide;
  S.add(new THREE.Mesh(new THREE.CylinderGeometry(R + 19, R + 19, 20, 48, 1, true), wallM), 0, SEA_Y + 9, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(R + 19, 12, 48, 1, true), wallM); S.add(roof, 0, SEA_Y + 25, 0);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, x = Math.sin(a) * (R + 6.5), z = Math.cos(a) * (R + 6.5); S.add(cyl(0.14, 0.14, 16, '#F6C624', 8), x, SEA_Y + 8, z); const sp = E.spot(['#FFF1C4', '#FFC4D8', '#C4E6FF', '#FFF1C4'][i], 13); S.add(sp, x * 0.92, 9.5, z * 0.92); sp.userData.head.lookAt(0, -3, 0); sp.userData.head.rotateX(-Math.PI / 2); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, b = a + Math.PI / 2; S.add(E.bunting(V3(Math.sin(a) * (R + 6.5), 9, Math.cos(a) * (R + 6.5)), V3(Math.sin(b) * (R + 6.5), 9, Math.cos(b) * (R + 6.5)), 16, 2.2)); }
  return S;
}
let starG = null;
function E_star() {
  if (starG) return starG;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  return (starG = new THREE.ShapeGeometry(s));
}

// ---------------------------------------------------------------- score games
export function star(ctx, R) {
  const S = start(ctx, 'night', R + 5, { motes: 'firefly' });
  isle(S, R, { top: matT('#3F8F6E', 'speckle', 1, 0.95), side: '#6E6A8A', rock: '#55526E', floor: matT('#4FA87E', 'speckle', 1, 0.95), fence: 'stone', fenceColor: '#8F95B8', seed: 9 });
  arc(S, 12, R + 2, R + 5.2, 1.6, (i) => (i % 4 === 2 ? E.darkTree(1.5) : E.pine(1.5 + (i % 3) * 0.4, false, ['#1F6E5E', '#2A8270', '#379A84'])), 5);
  for (let i = 0; i < 16; i++) { const a = i * 0.9 + 0.2, d = R + 0.9 + (i % 3) * 0.5; if (Math.cos(a) > 0.85) continue; S.add(E.mushroom(0.9 + (i % 3) * 0.3, ['#7AF0FF', '#FF9DE8', '#B8FF9B'][i % 3], true), Math.sin(a) * d, 0, -Math.cos(a) * d); }
  // a telescope and a camp
  const tx = R + 2.4, tz = -R * 0.35;
  [[-0.3, 0.2], [0.3, 0.2], [0, -0.35]].forEach(([x, z]) => S.add(m('cyl', '#C9CED9', [0.03, 1.3, 0.03], [0, 0, 0], [z, 0, -x]), tx + x, 0.6, tz + z));
  const tube = m('cyl', '#E8474C', [0.16, 1.5, 0.16]); tube.rotation.set(0.9, 0, 0.5); S.add(tube, tx, 1.5, tz);
  S.add(E.campTent('#F6C624', 1.1), -R - 2.6, 0, -R * 0.4, 1.0); S.add(E.lantern('#FFD98A', 1.4), -R - 1.3, 0, -R * 0.4 + 1.3); S.add(E.campTent('#9461E0', 1), -R - 3.4, 0, 2.2, 1.9);
  [[R + 3.6, 2.4, 1.2], [-R - 2, R * 0.5 + 2.5, 0.9]].forEach(([x, z, s], i) => S.add(E.rock(s, '#7F86A8', i + 9), x, 0, z));
  far(S, { lit: true, top: matT('#3E7A6A', 'speckle', 1, 0.95), tree: E.darkTree, boats: false });
  return S;
}

export function paint(ctx, HW, HD) {
  const S = start(ctx, 'desk', HW + 5, { groundY: -0.84 });
  // the canvas lies on an artist's desk among giant paints and brushes
  S.add(rbox(HW * 2 + 1.5, 0.3, HD * 2 + 1.5, matT('#E9DFCB', 'speckle', 1, 0.9), 0.1), 0, -0.68, 0);
  S.add(E.pencil(HW * 1.5, '#F6C624'), -HW * 0.2, -0.52, -HD - 2.4, 0.08); S.add(E.pencil(HW * 1.1, '#3FA9F5'), HW * 0.5, -0.52, -HD - 3.6, -0.12);
  S.add(E.brush(HW * 1.2, '#A97848', '#E8474C'), -HW - 3.0, -0.6, 0.5, 1.45);
  S.add(E.paintTube('#E8474C', 1.3), HW + 3.1, -0.48, -2.2, 1.2); S.add(E.paintTube('#2FA866', 1.3), HW + 3.6, -0.48, 1.6, 1.75); S.add(E.paintTube('#9461E0', 1.1), HW + 2.2, -0.55, 4.6, 0.6);
  S.add(E.jar('#3FA9F5', 1.6), -HW - 3.2, -0.84, -HD - 2.6); S.add(E.jar('#F26FAE', 1.2), -HW - 5.8, -0.84, -HD - 0.4);
  S.add(E.brush(5, '#F58B2A', '#F6C624').rotateZ(-1.25), -HW - 3.2, 2.2, -HD - 2.6, 0.5);
  PALETTE.slice(0, 9).forEach((c, i) => { const a = i * 2.4, d = HW + 2 + (i % 3) * 1.6; S.add(m('sphere', mat(c, 0.25), [0.5 + (i % 3) * 0.25, 0.07, 0.4 + (i % 2) * 0.3]), Math.sin(a) * d, -0.8, Math.cos(a) * (HD + 2.4 + (i % 2) * 1.2), a); });
  S.add(rbox(1.8, 0.7, 1.0, '#FF9DB0', 0.2), HW * 0.2 + 5, -0.5, HD + 3.2, 0.5); // an eraser
  S.add(rbox(HW * 1.6, 0.06, 1.1, mat('#F6C624', 0.4), 0.02), -2, -0.8, HD + 3.4, -0.06);
  for (let i = 0; i < Math.floor(HW * 1.6 / 0.5); i++) S.add(m('box', '#2B2140', [0.03, 0.01, i % 2 ? 0.25 : 0.45], [0, 0, 0]), -2 - HW * 0.8 + 0.25 + i * 0.5, -0.765, HD + 3.05, -0.06);
  [[-HW - 2.2, 3.6, 0.3], [HW * 0.4, -HD - 5.6, -0.2]].forEach(([x, z, ry]) => S.add(rbox(4.2, 0.03, 5.6, mat('#FFFFFF', 0.9), 0.01), x, -0.82, z, ry));
  return S;
}

export function crown(ctx, R) {
  const S = start(ctx, 'day', R + 5);
  isle(S, R, { floor: matT('#E6DCCB', 'cobble', 1.2, 0.9), fence: 'stone', fenceColor: '#CFCBD8', edge: '#B9A27A', seed: 11 });
  // castle walls and towers round the courtyard
  const D = R + 2.6;
  S.add(E.wall(D * 2 - 2, 2.6), 0, 0, -D); S.add(E.wall(D * 1.1, 2.6), -D, 0, -D * 0.42, Math.PI / 2); S.add(E.wall(D * 1.1, 2.6), D, 0, -D * 0.42, Math.PI / 2);
  S.add(E.tower(5.6, 1.25), -D, 0, -D); S.add(E.tower(5.6, 1.25, '#E8474C'), D, 0, -D); S.add(E.tower(4.2, 1.05, '#E8474C'), -D, 0, D * 0.14); S.add(E.tower(4.2, 1.05), D, 0, D * 0.14);
  S.add(rbox(2.6, 3.6, 1.0, matT('#CFCBD8', 'bricks', 1, 0.9), 0.06), 0, 1.8, -D); S.add(m('box', '#7A5548', [1.4, 2.1, 0.1]), 0, 1.05, -D + 0.52); S.add(m('cyl', '#7A5548', [0.7, 0.1, 0.7], [0, 0, 0], [Math.PI / 2, 0, 0]), 0, 2.1, -D + 0.52);
  [[-D * 0.5, '#E8474C'], [D * 0.5, '#4F6BEA']].forEach(([x, c]) => S.add(rbox(0.9, 1.9, 0.06, c, 0.03), x, 1.5, -D + 0.4));
  S.add(E.stall('#9461E0', '#FFF4DE', 0.9), -R - 0.9, 0, -R * 0.55 - 1, 0.8); S.add(E.barrel(), R + 1.3, 0, -R * 0.5); S.add(E.barrel(0.8), R + 1.9, 0, -R * 0.5 + 0.8); S.add(E.hay(), R + 0.9, 0, -R * 0.75 - 0.6, 0.6); S.add(E.crate(0.8), -R - 1.4, 0, 1.5, 0.4);
  arc(S, 7, R + 5.2, R + 6.4, 1.5, (i) => (i % 2 ? E.tree(1.6) : E.pine(1.7)), 4);
  S.add(E.flowers(26, [R * 2 + 12, 6], 5), 0, 0, R + 2); S.add(E.bush(1.1), -R - 3.4, 0, 3.6); S.add(E.bush(1), R + 3.6, 0, 3.2);
  far(S);
  return S;
}

export function fruit(ctx, R) {
  const S = start(ctx, 'morning', R + 5);
  isle(S, R, { floor: matT('#E3C795', 'speckle', 1, 0.95), fence: 'picket', edge: '#CDAA72', seed: 13 });
  S.add(E.barn(1.25), -R - 3.2, 0, -R * 0.55, 0.75); S.add(E.windmill(1.15), R + 3.4, 0, -R * 0.6, -0.5);
  arc(S, 8, R + 1.6, R + 4.6, 1.2, (i) => { const t = E.tree(1.5 + (i % 2) * 0.3); for (let k = 0; k < 7; k++) t.add(m('sphere', k % 3 ? '#E8474C' : '#F6C624', [0.13, 0.13, 0.13], [Math.sin(k * 2.1) * 0.95, 2.1 + Math.cos(k * 1.3) * 0.75, Math.cos(k * 2.1) * 0.95])); return t; }, 3);
  [[R + 1.5, 2.6, 0.3], [R + 2.5, 2.0, 1.2], [-R - 1.6, 2.8, 2]].forEach(([x, z, ry]) => S.add(E.hay(1), x, 0, z, ry)); S.add(E.hay(0.9), R + 2, 0.95, 2.3, 0.8);
  [[-R - 2.4, 3.6, '#E8474C'], [-R - 1.2, 4.4, '#F58B2A']].forEach(([x, z, c]) => { S.add(E.crate(0.8), x, 0, z, x); for (let k = 0; k < 5; k++) S.add(m('sphere', c, [0.17, 0.17, 0.17]), x + Math.sin(k * 1.3) * 0.22, 0.86, z + Math.cos(k * 1.3) * 0.22); });
  S.add(E.fenceLine(-R - 6, 3, -R - 6, -6), 0, 0, 0); S.add(E.fenceLine(R + 6, 3, R + 6, -6));
  S.add(E.flowers(50, [R * 2 + 11, R * 2 + 8], 6)); S.add(E.tufts(30, [R * 2 + 12, R * 2 + 8], 7));
  far(S);
  return S;
}

export function ghost(ctx, R) {
  const S = start(ctx, 'spooky', R + 5, { motes: 'firefly' });
  isle(S, R, { top: matT('#3F5A66', 'speckle', 1, 0.95), side: '#4A4660', rock: '#353248', floor: matT('#55507A', 'cobble', 1.2, 0.9), fence: 'iron', seed: 15 });
  S.add(E.hauntedHouse(1.15), 0.5, 0, -R - 3.6, -0.15);
  arc(S, 8, R + 1.8, R + 4.6, 1.6, (i) => (i === 3 || i === 4 ? null : E.bareTree(1.3 + (i % 3) * 0.3)), 6);
  for (let i = 0; i < 12; i++) { const a = i * 1.3 + 0.4, d = R + 1.1 + (i % 3) * 0.9; if (Math.cos(a) > 0.9) continue; S.add(E.pumpkin(0.8 + (i % 3) * 0.25, i % 2 === 0), Math.sin(a) * d, 0, -Math.cos(a) * d, a + 3); }
  [[-R - 0.9, 2.6, '#B8FF9B'], [R + 0.9, 2.6, '#FFB84A'], [-R * 0.72, -R - 0.7, '#FFB84A'], [R * 0.72, -R - 0.7, '#B8FF9B']].forEach(([x, z, c]) => S.add(E.lantern(c, 2.4), x, 0, z));
  [[-R - 3.4, 1.2], [R + 3.2, -0.4], [-R - 2.2, -R * 0.6], [R + 2.6, R * 0.4 + 1.5]].forEach(([x, z], i) => { S.add(rbox(0.7, 1.0 + (i % 2) * 0.3, 0.22, '#7F86A0', 0.2), x, 0.45, z, (i - 1.5) * 0.3); });
  for (let i = 0; i < 5; i++) S.add(E.bat(i, R + 3, 5.5 + (i % 2) * 1.5));
  far(S, { top: matT('#3F5A66', 'speckle', 1, 0.95), tree: E.bareTree, boats: false, lit: true });
  return S;
}

export function goal(ctx, HW, HD) {
  const S = start(ctx, 'dusk', HW + 5, { sun: ['#FFF6E6', 3.3, [3, 18, 8]], hemi: ['#E9E2FF', '#9AC88A', 1.25], bloom: 0.26 });
  S.add(land(outline('rect', HW + 7.5, HD + 8, { r: 3 }), { top: matT('#63B85C', 'speckle', 1, 0.95) }));
  S.add(patch(outline('rect', HW + 0.6, HD + 0.6, { r: 0.4 }), matT('#74CF63', 'mow', 0.42, 0.9, undefined, undefined, 0.25)));
  // white lines
  const chalk = mat('#FFFFFF', 0.9);
  [[0, -HD, HW * 2, 0.1], [0, HD, HW * 2, 0.1], [-HW, 0, 0.1, HD * 2], [HW, 0, 0.1, HD * 2], [0, 0, 0.1, HD * 2]].forEach(([x, z, w, d]) => S.add(m('box', chalk, [w, 0.012, d]), x, 0.02, z));
  S.add(ringFlat(1.7, 1.8, chalk, 0.022));
  [-1, 1].forEach((sx) => { S.add(m('box', chalk, [0.1, 0.012, HD * 1.1]), sx * (HW - 2.2), 0.02, 0); [-1, 1].forEach((sz) => S.add(m('box', chalk, [2.2, 0.012, 0.1]), sx * (HW - 1.1), 0.02, sz * HD * 0.55)); });
  // stands along the back and behind both goals, floodlights, boards in bright colours
  const back = S.add(E.stand(HW * 2 + 4, 5, '#56627A', 3), 0, 0, -HD - 2.6), L = S.add(E.stand(HD * 2, 3, '#56627A', 5), -HW - 3.4, 0, 0, Math.PI / 2), Rr = S.add(E.stand(HD * 2, 3, '#56627A', 7), HW + 3.4, 0, 0, -Math.PI / 2);
  S.cheer = (k) => [back, L, Rr].forEach((s) => s.userData.cheer(k));
  [[-1, -1], [1, -1]].forEach(([sx, sz]) => S.add(E.floodlight(8.5), sx * (HW + 5), 0, sz * (HD + 6), sx * -0.6));
  for (let i = 0; i < 8; i++) S.add(rbox(HW / 4 - 0.1, 0.55, 0.1, PALETTE[(i * 5 + 2) % 12], 0.03), -HW + (i + 0.5) * (HW / 4), 0.3, -HD - 1.3);
  for (let i = 0; i < 8; i++) S.add(rbox(HW / 4 - 0.1, 0.45, 0.1, PALETTE[(i * 7 + 1) % 12], 0.03), -HW + (i + 0.5) * (HW / 4), 0.25, HD + 1.3);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => S.add(E.flag(sx < 0 ? '#FF6B5E' : '#4F8CF0', 1.5), sx * HW, 0, sz * HD));
  S.add(rbox(5, 1.8, 0.3, '#2B2140', 0.1), 0, 6.6, -HD - 7); [-1.9, 1.9].forEach((x) => S.add(m('cyl', '#56627A', [0.1, 6, 0.1]), x, 3, -HD - 7));
  S.add(m('box', glowMat('#FF6B5E', 1.6), [1.6, 1.0, 0.05]), -1.2, 6.6, -HD - 6.83); S.add(m('box', glowMat('#4F8CF0', 1.6), [1.6, 1.0, 0.05]), 1.2, 6.6, -HD - 6.83);
  arc(S, 6, HW + 8.5, HW + 9.5, 1.0, (i) => E.tree(1.8), 3);
  far(S, { boats: false });
  return S;
}

// ---------------------------------------------------------------- races, memory, timing
export function paddle(ctx, L, hz) {
  const S = start(ctx, 'day', L / 2 + 3);
  const bankY = SEA_Y + 0.9;
  [-1, 1].forEach((s) => {
    S.add(land(outline('rect', L / 2 + 9, 3.6, { r: 2.5 }), { y: bankY, th: 0.4, step: 0.6 }), 0, 0, s * (hz + 5.2));
    for (let i = 0; i < 9; i++) S.add(E.reeds(4 + (i % 3), 0.9), -L / 2 - 4 + i * (L + 8) / 8, bankY, s * (hz + 1.9));
  });
  const z0 = -hz - 5.2;
  [[-L * 0.42, 1.7, 0], [-L * 0.2, 1.5, 1], [L * 0.05, 1.8, 0], [L * 0.3, 1.5, 2], [L * 0.52, 1.7, 0]].forEach(([x, h, k]) => S.add([E.tree, E.pine, E.cherry][k](h), x, bankY, z0 - 1.6, x));
  S.add(E.tent('#F6C624', '#FFF4DE', 1), -L * 0.31, bankY, z0 - 0.6); S.add(E.stall('#E8474C', '#FFF4DE', 0.9), L * 0.17, bankY, z0 - 0.4);
  const spots = []; for (let x = -L / 2; x <= L / 2 + 2; x += 0.6) if ((x * 7.3) % 1 < 0.8) spots.push([x, bankY, z0 + 2.2 + ((x * 3) % 1) * 0.6]);
  const cr = S.add(E.crowd(spots, 4)); S.cheer = cr.userData.cheer;
  for (let i = 0; i < 5; i++) S.add(E.bunting(V3(-L / 2 + i * L / 5, bankY + 2.4, z0 + 1.4), V3(-L / 2 + (i + 1) * L / 5, bankY + 2.4, z0 + 1.4), 9, 0.5));
  for (let i = 0; i <= 5; i++) S.add(m('cyl', '#EDE6D6', [0.05, 2.4, 0.05]), -L / 2 + i * L / 5, bankY + 1.2, z0 + 1.4);
  // near bank: low things only, so the boats stay in view
  S.add(E.flowers(40, [L + 10, 3.5], 5), 0, bankY, hz + 5); [-L * 0.36, 0, L * 0.38].forEach((x, i) => S.add(E.bush(1), x, bankY, hz + 4.6 + i * 0.4)); S.add(E.rock(0.9, '#B9BFCC', 2), -L * 0.18, bankY, hz + 3.4); S.add(E.rock(0.7, '#B9BFCC', 5), L * 0.24, bankY, hz + 3.2);
  S.add(rbox(1.8, 0.2, hz * 2 + 2.4, matT('#C99A5B', 'planks', 0.5, 0.8), 0.05), -L / 2 - 2.1, SEA_Y + 0.25, 0);
  S.add(E.arch(hz * 2 + 2.6, 5.4), L / 2, SEA_Y, 0, Math.PI / 2);
  far(S, { boats: false });
  return S;
}

export function sneaky(ctx, W, Z0) {
  const S = start(ctx, 'morning', 15);
  S.add(land(outline('rect', W / 2 + 7, Z0 + 7.5, { r: 4 }), {}), 0, 0, -2.2);
  S.add(patch(outline('rect', W / 2 + 1.1, Z0 + 2.2, { r: 1 }), matT('#EBD6A4', 'cobble', 1.3, 0.9)), 0, 0.012, -0.4);
  // hedges and lamps along the path, and the Watcher at the far end
  [-1, 1].forEach((s) => {
    for (let z = -Z0 - 1; z <= Z0 + 1.2; z += 1.45) S.add(E.bush(1.15, (z * 10 | 0) % 2 ? ['#4DB873', '#6BCB86'] : ['#58BF7C', '#86D99A']), s * (W / 2 + 2.1), 0, z, z);
    [-Z0 * 0.75, 0, Z0 * 0.75].forEach((z) => S.add(E.lantern('#FFE7A0', 2.3), s * (W / 2 + 1.4), 0, z));
    [[3.6, -6, 1.7], [4.6, 1, 1.5], [3.8, 7, 1.8], [5.4, -11, 1.6]].forEach(([dx, z, h], i) => S.add((i % 2 ? E.cherry : E.tree)(h), s * (W / 2 + dx), 0, z, z));
  });
  const wz = -Z0 - 3.3, c1 = '#7A6BD9', c2 = '#5A4DB8';
  S.add(cyl(1.7, 2.0, 0.6, '#CFCBD8', 24), 0, 0.3, wz); S.add(m('sphere', c1, [1.5, 1.7, 1.4]), 0, 2.1, wz); S.add(m('sphere', '#FFF4DE', [1.0, 1.15, 0.5]), 0, 1.9, wz + 1.05);
  [-1, 1].forEach((s) => { S.add(m('sphere', c2, [0.4, 1.1, 0.8]), s * 1.45, 2.0, wz, 0); S.add(m('cone', '#F59E2A', [0.3, 0.3, 0.42]), s * 0.6, 0.72, wz + 1.0); });
  const head = new THREE.Group(); head.position.set(0, 4.4, wz);
  head.add(m('sphere', c1, [1.25, 1.1, 1.15]), m('cone', c2, [0.3, 0.7, 0.24], [-0.85, 0.95, 0], [0, 0, 0.5]), m('cone', c2, [0.3, 0.7, 0.24], [0.85, 0.95, 0], [0, 0, -0.5]), m('sphere', '#FFF4DE', [0.72, 0.72, 0.3], [0, 0.05, 0.95]), m('cone', '#F59E2A', [0.2, 0.42, 0.2], [0, -0.5, 1.15], [1.9, 0, 0]));
  ctx.stage.add(head); S.head = head;
  S.add(E.flowers(60, [W + 13, Z0 * 2 + 12], 8), 0, 0, -1);
  [[-W / 2 - 1, -Z0], [W / 2 + 1, -Z0]].forEach(([x, z]) => S.add(E.flag('#E8474C', 2.2), x, 0, z));
  far(S);
  return S;
}

export function stones(ctx, W, ZB) {
  const S = start(ctx, 'day', 16);
  const hw = W / 2 + 4.2;
  S.add(land(outline('rect', hw, 2.9, { r: 1.6 }), { side: '#C9A873' }), 0, 0, ZB + 2.9);
  S.add(land(outline('rect', hw, 4.6, { r: 2 }), { side: '#C9A873' }), 0, 0, -ZB - 4.6);
  S.add(patch(outline('rect', W / 2 + 1.4, 1.4, { r: 0.6 }), SAND()), 0, 0.012, -ZB - 1.6);
  // jungle at the far side, with a waterfall off a cliff
  [[-hw + 1.2, 1.9], [-hw * 0.45, 1.6], [0.5, 2.0], [hw * 0.5, 1.6], [hw - 1.4, 1.9]].forEach(([x, h], i) => S.add(i % 2 ? E.palm(h, 0.25) : E.tree(h, ['#2F9A5C', '#49B56E', '#237A4A', '#63C883']), x, 0, -ZB - 6.4 - (i % 2) * 1.2, x));
  [[-hw * 0.7, -ZB - 4.2], [hw * 0.72, -ZB - 4.6], [-hw * 0.2, -ZB - 7.6], [hw * 0.3, -ZB - 7.9]].forEach(([x, z], i) => S.add(E.bush(1.2, ['#2F9A5C', '#49B56E']), x, 0, z, i));
  const cx = -hw - 4.5;
  S.add(E.spire(11, '#8E9AA0', 3), cx, SEA_Y - 0.5, -2); S.add(E.spire(8, '#7C8A90', 5), cx - 1, SEA_Y - 0.5, 4); S.add(E.spire(9, '#99A5AB', 6), cx + 0.5, SEA_Y - 0.5, -7.5);
  S.add(E.waterfall(2.6, 8.2), cx + 2.35, SEA_Y, -1.5, Math.PI / 2 - 0.25);
  S.add(E.spire(9, '#8E9AA0', 9), hw + 5, SEA_Y - 0.5, -4); S.add(E.spire(6, '#99A5AB', 12), hw + 4.4, SEA_Y - 0.5, 3);
  [[-hw + 0.8, ZB + 1], [hw - 0.8, ZB + 1], [-hw + 0.8, -ZB - 0.9], [hw - 0.8, -ZB - 0.9]].forEach(([x, z]) => S.add(E.reeds(6, 1.1), x, 0, z));
  S.add(E.sign('#FFF4DE', 1.3), -W / 2 - 2.6, 0, ZB + 1.4, 0.3); S.add(E.flag('#E8474C', 2.4), -W / 2 - 1.6, 0, -ZB - 0.5); S.add(E.flag('#E8474C', 2.4), W / 2 + 1.6, 0, -ZB - 0.5);
  S.add(E.flowers(30, [W + 7, 4.5], 9), 0, 0, ZB + 3); S.add(E.rock(1, '#B9BFCC', 3), W / 2 + 3, 0, ZB + 2.2); S.add(E.tufts(20, [W + 7, 4.5], 4), 0, 0, ZB + 3);
  for (let i = 0; i < 7; i++) { const x = (i - 3) * (W / 6) * 1.25 + 0.7, z = ((i * 5) % 7 - 3) * 1.9; S.add(disc(0.5 + (i % 3) * 0.12, mat('#4DB873', 0.6), 0, 14), x, SEA_Y + 0.06, z + 0.9); }
  far(S, { boats: false, tree: E.palm });
  return S;
}

// a stage of planks with its edge trimmed
function boards(S, W, D, c = '#D9A86E', z = 0.2, trim = '#8A5A3A') { S.add(rbox(W, 0.8, D, matT(c, 'planks', 0.6, 0.8), 0.12), 0, -0.4, z); S.add(rbox(W + 0.3, 0.3, D + 0.3, trim, 0.08), 0, -0.72, z); }

export function copycat(ctx, W) {
  const S = start(ctx, 'studio', 12, { groundY: -3.2, fog: ['#0C0A1C', 30, 80] });
  boards(S, W + 2, 7.6, '#C99458');
  // a theatre: red curtains, footlights, lamps from above, heads in the stalls
  S.add(E.curtain(W + 8, 9, '#B8323A'), 0, -0.8, -4.4);
  [-1, 1].forEach((s) => { S.add(E.curtain(3, 9, '#A02A34'), s * (W / 2 + 3.4), -0.8, -2.6); S.add(cyl(0.24, 0.24, 9.4, '#F6C624', 12, 0.4), s * (W / 2 + 1.6), 3.9, -1.9); });
  S.add(rbox(W + 9, 1.5, 0.6, '#A02A34', 0.2), 0, 8.4, -1.9); S.add(rbox(W + 9.4, 0.3, 0.8, '#F6C624', 0.1, 0.4), 0, 7.6, -1.9);
  S.add(E.lights(V3(-W / 2 - 4.4, 7.35, -1.4), V3(W / 2 + 4.4, 7.35, -1.4), 26, 0.01, ['#FFE9A8']));
  for (let x = -W / 2 - 0.6; x <= W / 2 + 0.6; x += 0.95) { S.add(m('sphere', glowMat('#FFE9A8', 2.4), [0.13, 0.13, 0.13]), x, 0.12, 3.85); S.add(m('cyl', '#2B2140', [0.16, 0.12, 0.16]), x, 0.05, 3.95); }
  [-0.3, 0.3].forEach((k, i) => { const sp = E.spot(i ? '#FFD9A0' : '#FFF1C4', 11); S.add(sp, k * W * 1.2, 8.2, 3); sp.userData.head.rotation.set(-0.5, 0, k * 1.1); S.tick((t) => { sp.userData.head.rotation.z = k * 1.1 + Math.sin(t * 0.6 + i * 2) * 0.12; }); });
  const spots = [];
  for (let row = 0; row < 4; row++) for (let x = -W / 2 - 4; x <= W / 2 + 4; x += 0.62) spots.push([x + (row % 2) * 0.3, -3.0 + row * 0.12, 6.6 + row * 0.9]);
  const cr = S.add(E.crowd(spots, 6)); S.cheer = cr.userData.cheer;
  return S;
}

export function quick(ctx, W) {
  const S = start(ctx, 'desert', 13, { groundY: -0.8, motes: 'dust' });
  boards(S, W + 1.5, 7.4, '#D9A86E');
  // a dusty main street at high noon
  const fr = [['#D9A86E', '#8A5A3A', 3.4, 3], ['#C98A6A', '#7A4638', 3, 3.6], ['#E3C08A', '#8A5A3A', 3.6, 2.8], ['#B9CFC0', '#5E7A6A', 3, 3.2]];
  fr.forEach(([c, t, w, h], i) => S.add(E.western(w, h, c, t), (i - 1.5) * (W + 9) / 4, -0.8, -8.6 - (i % 2) * 0.5));
  [-1.7, 1.7].forEach((x) => S.add(m('cyl', '#8A5A3A', [0.16, 6.4, 0.16]), x, 2.4, -3.4)); S.add(rbox(4.4, 0.34, 0.34, '#8A5A3A', 0.08), 0, 5.7, -3.4); S.add(m('cyl', '#EDE6D6', [0.03, 0.6, 0.03]), 0, 5.3, -3.4);
  [[-W / 2 - 3.6, -2, 1.5], [W / 2 + 4.2, -3.6, 1.8], [-W / 2 - 6.2, -6.6, 1.2], [W / 2 + 2.6, 2.6, 1.1]].forEach(([x, z, s]) => S.add(E.cactus(s), x, -0.8, z, x));
  S.add(E.barrel(1.1), -W / 2 - 1.8, -0.8, -3.2); S.add(E.barrel(0.9), -W / 2 - 2.6, -0.8, -2.6); S.add(E.crate(0.9), W / 2 + 1.7, -0.8, -3.4, 0.4); S.add(E.hay(0.9), W / 2 + 2.6, -0.8, 0.6, 1);
  S.add(E.fenceLine(-W / 2 - 5.5, 1.8, -W / 2 - 1.6, 1.8, '#8A5A3A', 0.9), 0, -0.8, 0); S.add(E.fenceLine(W / 2 + 1.6, -1, W / 2 + 5.5, -1, '#8A5A3A', 0.9), 0, -0.8, 0);
  [[-32, -42, 3.2], [20, -52, 4], [48, -34, 2.6], [-58, -30, 3]].forEach(([x, z, s]) => S.add(E.mesa(s), x, -0.8, z));
  [[-9, 2], [11, -6], [-16, -12]].forEach(([x, z], i) => S.add(E.rock(0.8 + i * 0.3, '#C98A5A', i + 2), x, -0.8, z));
  const weeds = [0, 1].map((i) => { const w = new THREE.Group(); for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 5, 14), mat('#B98A55', 0.9)); t.rotation.set(k * 0.8, k * 1.1, 0); w.add(t); } S.add(w, 0, -0.38, 5 + i * 1.6); return w; });
  S.tick((t) => weeds.forEach((w, i) => { const x = ((t * (2.2 + i) + i * 17) % 44) - 22; w.position.x = x; w.position.y = -0.38 + Math.abs(Math.sin(t * 3 + i)) * 0.3; w.rotation.z = -t * 3; }));
  return S;
}

export function sky(ctx, W) {
  const S = start(ctx, 'dusk', 14);
  S.add(land(outline('rect', W / 2 + 9, 9.5, { r: 4 }), { top: matT('#6FB864', 'speckle', 1, 0.95) }), 0, -0.8, -3);
  S.add(rbox(W + 1.2, 0.8, 7.2, matT('#FFFFFF', 'stripes', 0.5, 0.8, '#E8474C', '#FFF4DE'), 0.12), 0, -0.4, 0.2); S.add(rbox(W + 0.6, 0.06, 6.6, matT('#E9DDF7', 'planks', 0.6, 0.8), 0.02), 0, 0.0, 0.2);
  // the fair behind: a big wheel, tents, lights
  S.add(E.ferris(5.2), W * 0.32, -0.8, -9.5, -0.3);
  S.add(E.tent('#E8474C', '#FFF4DE', 1.5), -W * 0.42 - 2, -0.8, -7.5); S.add(E.tent('#3FA9F5', '#FFF4DE', 1.1), -W * 0.1, -0.8, -9.2); S.add(E.stall('#F6C624', '#FFF4DE'), W / 2 + 4.6, -0.8, -3.6, -0.8); S.add(E.stall('#2FA866', '#FFF4DE'), -W / 2 - 5, -0.8, -2.6, 0.8);
  const ps = [-1, -0.33, 0.33, 1].map((k) => { const x = k * (W / 2 + 5); S.add(m('cyl', '#EDE6D6', [0.07, 5.6, 0.07]), x, 2, -5); return V3(x, 4.8, -5); });
  for (let i = 0; i < 3; i++) S.add(E.lights(ps[i], ps[i + 1], 12, 0.9));
  S.add(E.balloons(5), W / 2 + 3.2, -0.8, -1.4); S.add(E.balloons(4), -W / 2 - 3.4, -0.8, 0.2); S.add(E.crate(0.9), W / 2 + 2.4, -0.8, 1.2, 0.4); S.add(E.barrel(), -W / 2 - 2.2, -0.8, 2);
  S.add(E.flowers(40, [W + 16, 16], 3), 0, -0.8, -3);
  far(S, { lit: true });
  return S;
}

// ---------------------------------------------------------------- new control styles
export function sling(ctx, W, ZW, H) {
  const S = start(ctx, 'morning', 15);
  S.add(land(outline('rect', W / 2 + 9, 11, { r: 4 }), {}), 0, 0, -3);
  S.add(patch(outline('rect', W / 2 + 1.5, 3.2, { r: 1 }), DIRT()), 0, 0.012, 3.4);
  // the booth: striped back wall, shelves, awning with bulbs
  S.add(rbox(W + 3, H + 2.4, 0.5, matT('#FFFFFF', 'stripes', (W + 3) / 8, 0.85, '#3FA9F5', '#EAF6FF', 1), 0.08), 0, (H + 2.4) / 2, ZW - 0.45);
  [-1, 1].forEach((s) => { S.add(rbox(0.5, H + 3.2, 5.2, matT('#E8474C', 'planks', 0.6, 0.8), 0.1), s * (W / 2 + 1.5), (H + 3.2) / 2, ZW + 2.2); });
  S.add(rbox(W + 4.2, 0.9, 5.4, matT('#FFFFFF', 'stripes', (W + 4) / 5, 0.8, '#E8474C', '#FFF4DE', 1), 0.15), 0, H + 3.4, ZW + 2.3);
  S.add(rbox(W + 3, 1.0, 1.0, matT('#C99A5B', 'planks', 0.6, 0.8), 0.08), 0, 0.5, ZW + 0.4);
  S.add(E.lights(V3(-W / 2 - 2, H + 2.85, ZW + 5), V3(W / 2 + 2, H + 2.85, ZW + 5), 24, 0.01));
  S.add(E.tent('#F6C624', '#FFF4DE', 1.4), -W / 2 - 6, 0, -5); S.add(E.ferris(4.2), W / 2 + 7.5, 0, -9, -0.5); S.add(E.balloons(5), W / 2 + 3.4, 0, 2.5); S.add(E.balloons(4), -W / 2 - 3.2, 0, 1.6);
  S.add(E.stall('#9461E0', '#FFF4DE'), W / 2 + 5.4, 0, 0, -1); S.add(E.crate(0.9), -W / 2 - 3.2, 0, 4.4, 0.3); S.add(E.barrel(), -W / 2 - 4.2, 0, 3.8);
  S.add(E.flowers(40, [W + 16, 8], 3), 0, 0, 4);
  far(S);
  return S;
}

export function hurdles(ctx, L, hz) {
  const S = start(ctx, 'day', 16);
  S.add(land(outline('rect', L / 2 + 12, hz + 9, { r: 5 }), { top: matT('#63B85C', 'mow', 0.3, 0.95) }), 0, 0, -2.5);
  S.add(patch(outline('rect', L / 2 + 5, hz + 0.3, { r: 0.3 }), matT('#D9603F', 'speckle', 1, 0.95)));
  // stands the whole way along, flags, a finish banner
  const stands = [];
  for (let x = -L / 2; x <= L / 2 + 1; x += 16.5) { stands.push(S.add(E.stand(15.5, 5, '#56627A', x + 60), x + 4, 0, -hz - 3.4)); S.add(E.flag(PALETTE[Math.abs(x * 3 | 0) % 12], 5.2), x - 4.1, 0, -hz - 6.2); }
  S.cheer = (k) => stands.forEach((s) => s.userData.cheer(k));
  for (let x = -L / 2 - 4; x <= L / 2 + 4; x += 4) S.add(rbox(3.8, 0.5, 0.1, PALETTE[Math.abs(x) % 12 | 0], 0.03), x, 0.28, -hz - 1.3);
  S.add(E.arch(hz * 2 + 1.6, 4.2), L / 2, 0, 0, Math.PI / 2);
  for (let x = -L / 2 + 6; x <= L / 2; x += 13) { S.add(E.bush(1.1), x, 0, hz + 2.6); S.add(E.flowers(8, [4, 1.4], x + 70), x + 5, 0, hz + 2.4); }
  [[-L / 2 - 8, -4], [L / 2 + 8, -5]].forEach(([x, z]) => S.add(E.floodlight(9), x, 0, z, x < 0 ? 0.7 : -0.7));
  far(S, { boats: false });
  return S;
}

export function curl(ctx, HW, Z0, Z1) {
  const S = start(ctx, 'winter', 16, { motes: 'snow' });
  const cz = (Z0 + Z1) / 2, hd = (Z0 - Z1) / 2;
  S.add(land(outline('rect', HW + 8, hd + 7.5, { r: 5 }), { top: SNOW(), side: '#CFEAFA', rock: '#A8D4EE' }), 0, 0, cz - 1);
  S.add(patch(outline('rect', HW, hd, { r: 1.5 }), matT('#CFEFFF', 'ice', 0.6, 0.12)), 0, 0.012, cz);
  // snow banks round the rink, a cabin, firs, snowmen
  for (let i = 0; i < 44; i++) { const t = i / 44, per = 2 * (2 * HW + 2 * hd), d = t * per; let x, z; if (d < 2 * HW) { x = -HW + d; z = cz - hd - 0.5; } else if (d < 2 * HW + 2 * hd) { x = HW + 0.5; z = cz - hd + (d - 2 * HW); } else if (d < 4 * HW + 2 * hd) { continue; } else { x = -HW - 0.5; z = cz + hd - (d - 4 * HW - 2 * hd); } S.add(m('sphere', mat('#FFFFFF', 0.85), [1.0 + (i % 3) * 0.25, 0.5 + (i % 2) * 0.18, 0.8]), x, 0.05, z); }
  S.add(E.house('#B9824F', '#FFFFFF', 1.25, true), -HW - 4.2, 0, Z1 - 1.5, 0.6); S.add(E.snowman(1.1), HW + 2.6, 0, cz + 1, -0.6); S.add(E.snowman(0.8), -HW - 2.4, 0, cz + 3, 0.5);
  arc(S, 9, HW + 4, HW + 7, 1.3, (i) => E.pine(1.7 + (i % 3) * 0.5, true, ['#2E7A72', '#3A8E84', '#4AA398']), 5, 0);
  [-1, 1].forEach((s) => { [Z1 + 1, cz, Z0 - 2].forEach((z) => S.add(E.lantern('#FFD98A', 2.2), s * (HW + 1.5), 0, z)); });
  S.add(E.lights(V3(-HW - 1.5, 2.6, Z1 + 1), V3(HW + 1.5, 2.6, Z1 + 1), 16, 0.9)); S.add(E.flag('#E8474C', 2.6), HW + 1.8, 0, Z1 - 0.6); S.add(E.flag('#3FA9F5', 2.6), -HW - 1.8, 0, Z1 - 0.6);
  far(S, { top: SNOW(), side: '#CFEAFA', tree: (h) => E.pine(h, true), boats: false });
  return S;
}
