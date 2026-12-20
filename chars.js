// The cast: twelve round toy animals, each built from simple shapes and moved by code.
import { THREE, PALETTE, m, mat, lerpAngle } from './world.js';

export const SPECIES = ['cat', 'rabbit', 'owl', 'elephant', 'goat', 'camel', 'turtle', 'lion', 'parrot', 'sheep', 'hedgehog', 'giraffe'];
const CREAM = '#FFF4DE', INK = '#2B2140', PINK = '#FF9DB0';

function shade(hex, k) { // k < 0 darker, k > 0 lighter
  const c = new THREE.Color(hex);
  if (k < 0) c.multiplyScalar(1 + k); else c.lerp(new THREE.Color('#FFFFFF'), k);
  return '#' + c.getHexString();
}
function pair(fn) { return [fn(-1), fn(1)]; }

export function makeChar(idx) {
  const kind = SPECIES[idx % 12];
  const col = PALETTE[idx % 12], dark = shade(col, -0.28), light = shade(col, 0.4);
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.26, 6, 18), mat(col));
  body.position.y = 0.55; body.castShadow = true;
  tilt.add(body);
  tilt.add(m('sphere', CREAM, [0.27, 0.3, 0.14], [0, 0.5, 0.26]));
  const feet = pair((s) => m('sphere', dark, [0.14, 0.1, 0.19], [s * 0.17, 0.1, 0.05]));
  feet.forEach((f) => root.add(f));
  const arms = pair((s) => m('sphere', col, [0.1, 0.15, 0.1], [s * 0.41, 0.6, 0.02]));
  arms.forEach((a) => tilt.add(a));

  const head = new THREE.Group();
  head.position.y = 1.14;
  tilt.add(head);
  head.add(m('sphere', col, [0.42, 0.39, 0.4]));
  const muzzle = m('sphere', CREAM, [0.2, 0.14, 0.13], [0, -0.09, 0.33]);
  const nose = m('sphere', INK, [0.055, 0.04, 0.04], [0, -0.03, 0.45]);
  head.add(muzzle, nose);
  const eyes = pair((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.16, 0.07, 0.35);
    e.add(m('sphere', INK, [0.062, 0.075, 0.04], [0, 0, 0], null, 0.25));
    const gl = m('sphere', '#FFFFFF', [0.022, 0.022, 0.02], [0.018, 0.03, 0.035], null, 0.2);
    gl.castShadow = false;
    e.add(gl);
    return e;
  });
  eyes.forEach((e) => head.add(e));
  pair((s) => head.add(m('sphere', PINK, [0.075, 0.05, 0.03], [s * 0.27, -0.07, 0.29])));

  const H = (o) => head.add(o), B = (o) => tilt.add(o);
  switch (kind) {
    case 'cat':
      pair((s) => { H(m('cone', col, [0.15, 0.26, 0.11], [s * 0.25, 0.36, 0], [0, 0, -s * 0.35])); H(m('cone', PINK, [0.08, 0.15, 0.06], [s * 0.25, 0.34, 0.05], [0, 0, -s * 0.35])); });
      B(m('sphere', dark, [0.07, 0.3, 0.07], [0, 0.55, -0.42], [-0.7, 0, 0]));
      break;
    case 'rabbit':
      pair((s) => { H(m('sphere', col, [0.09, 0.32, 0.07], [s * 0.15, 0.56, -0.03], [0, 0, -s * 0.16])); H(m('sphere', PINK, [0.045, 0.22, 0.03], [s * 0.15, 0.56, 0.03], [0, 0, -s * 0.16])); });
      B(m('sphere', '#FFFFFF', [0.13, 0.13, 0.13], [0, 0.4, -0.38]));
      break;
    case 'owl':
      muzzle.visible = nose.visible = false;
      pair((s) => { H(m('cone', dark, [0.1, 0.24, 0.08], [s * 0.27, 0.36, 0], [0, 0, -s * 0.6])); H(m('sphere', CREAM, [0.15, 0.16, 0.05], [s * 0.16, 0.07, 0.31])); });
      H(m('cone', '#F59E2A', [0.07, 0.15, 0.07], [0, -0.07, 0.43], [1.9, 0, 0]));
      pair((s) => B(m('sphere', dark, [0.08, 0.26, 0.2], [s * 0.4, 0.58, -0.02])));
      break;
    case 'elephant':
      muzzle.visible = nose.visible = false;
      pair((s) => { H(m('sphere', light, [0.27, 0.3, 0.07], [s * 0.5, 0.04, -0.04], [0, s * 0.35, 0])); });
      [[0.13, -0.08, 0.4], [0.11, -0.2, 0.48], [0.095, -0.32, 0.52], [0.085, -0.43, 0.52], [0.08, -0.52, 0.47]].forEach(([r, y, z]) => H(m('sphere', col, [r, r, r], [0, y, z])));
      break;
    case 'goat':
      pair((s) => { H(m('cone', CREAM, [0.065, 0.3, 0.065], [s * 0.17, 0.42, -0.06], [-0.5, 0, -s * 0.25])); H(m('sphere', dark, [0.17, 0.06, 0.09], [s * 0.45, 0.06, 0], [0, 0, s * 0.5])); });
      H(m('cone', CREAM, [0.07, 0.2, 0.07], [0, -0.3, 0.3], [Math.PI, 0, 0]));
      break;
    case 'camel':
      muzzle.scale.set(0.24, 0.17, 0.2); muzzle.position.z = 0.34; nose.position.z = 0.52;
      pair((s) => H(m('sphere', dark, [0.08, 0.1, 0.05], [s * 0.3, 0.33, 0])));
      B(m('sphere', dark, [0.27, 0.3, 0.26], [0, 0.93, -0.24]));
      break;
    case 'turtle':
      B(m('sphere', dark, [0.46, 0.44, 0.3], [0, 0.6, -0.2]));
      B(m('sphere', shade(col, -0.45), [0.3, 0.29, 0.26], [0, 0.62, -0.3]));
      break;
    case 'lion':
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; H(m('sphere', dark, [0.17, 0.17, 0.15], [Math.cos(a) * 0.37, Math.sin(a) * 0.35, -0.08])); }
      pair((s) => H(m('sphere', col, [0.1, 0.1, 0.06], [s * 0.28, 0.34, 0.08])));
      B(m('sphere', dark, [0.1, 0.1, 0.1], [0, 0.72, -0.5]));
      B(m('sphere', col, [0.045, 0.2, 0.045], [0, 0.55, -0.42], [-0.9, 0, 0]));
      break;
    case 'parrot':
      muzzle.visible = nose.visible = false;
      [-1, 0, 1].forEach((k) => H(m('cone', k ? light : '#FFD84A', [0.07, 0.3, 0.07], [k * 0.09, 0.46, -0.05], [-0.3, 0, -k * 0.4])));
      H(m('cone', '#FFC531', [0.1, 0.22, 0.1], [0, -0.06, 0.42], [2.05, 0, 0]));
      pair((s) => B(m('sphere', dark, [0.07, 0.25, 0.2], [s * 0.41, 0.56, -0.04])));
      B(m('box', dark, [0.2, 0.05, 0.4], [0, 0.34, -0.48], [0.5, 0, 0]));
      break;
    case 'sheep':
      [[0, 0.38, 0], [-0.2, 0.33, 0.02], [0.2, 0.33, 0.02], [-0.1, 0.36, -0.2], [0.12, 0.36, -0.2], [0, 0.3, 0.18], [-0.3, 0.2, -0.15], [0.3, 0.2, -0.15]]
        .forEach(([x, y, z]) => H(m('sphere', CREAM, [0.17, 0.16, 0.17], [x, y, z])));
      pair((s) => H(m('sphere', dark, [0.16, 0.06, 0.09], [s * 0.46, 0.04, 0], [0, 0, s * 0.6])));
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.4; if (Math.sin(a) > 0.75) continue; B(m('sphere', CREAM, [0.16, 0.16, 0.16], [Math.cos(a) * 0.3, 0.6 + (i % 2) * 0.12, Math.sin(a) * 0.3 - 0.05])); }
      break;
    case 'hedgehog':
      for (let i = 0; i < 16; i++) {
        const a = Math.PI + ((i % 8) / 7 - 0.5) * 2.6, up = i < 8 ? 0.55 : 1.05;
        const x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.36;
        const sp = m('cone', shade(col, -0.5), [0.08, 0.26, 0.08], [0, 0, 0]);
        const holder = new THREE.Group();
        holder.position.set(x, i < 8 ? 0.62 : 1.3, z * (i < 8 ? 1 : 0.9));
        holder.lookAt(holder.position.x * 3, holder.position.y + up, holder.position.z * 3);
        sp.rotation.x = Math.PI / 2;
        holder.add(sp); B(holder);
      }
      pair((s) => H(m('sphere', dark, [0.09, 0.09, 0.05], [s * 0.3, 0.3, 0.1])));
      break;
    case 'giraffe':
      pair((s) => {
        H(m('cyl', dark, [0.035, 0.2, 0.035], [s * 0.13, 0.44, -0.02])); H(m('sphere', dark, [0.065, 0.065, 0.065], [s * 0.13, 0.56, -0.02]));
        H(m('sphere', col, [0.15, 0.06, 0.08], [s * 0.45, 0.16, 0], [0, 0, s * 0.3]));
      });
      [[0.3, 0.7, -0.14], [-0.31, 0.5, -0.1], [0.05, 0.8, -0.33], [-0.12, 0.45, -0.33], [0.28, 0.4, -0.2]].forEach(([x, y, z]) => B(m('sphere', dark, [0.09, 0.1, 0.09], [x, y, z])));
      break;
  }

  const c = {
    root, tilt, head, feet, arms, eyes, kind, color: col,
    phase: Math.random() * 6, t: Math.random() * 10, blink: 1 + Math.random() * 3, sq: 1, sqv: 0, yaw: 0, wasAir: false,
    // speed 0..1, yaw in radians (0 faces the camera), air = off the ground, mood: '', 'cheer', 'sad', 'flail'
    update(dt, speed = 0, yaw = null, air = false, mood = '') {
      c.t += dt;
      if (yaw != null) c.yaw = lerpAngle(c.yaw, yaw, Math.min(1, dt * 12));
      root.rotation.y = c.yaw;
      const w = Math.min(1, speed);
      c.phase += dt * (5 + w * 9) * (w > 0.05 ? 1 : 0);
      const s = Math.sin(c.phase), co = Math.cos(c.phase);
      // squash and stretch on a spring
      if (c.wasAir && !air) c.sqv = -4.5;
      c.wasAir = air;
      c.sqv += (1 - c.sq) * 160 * dt - c.sqv * 11 * dt;
      c.sq = Math.max(0.6, Math.min(1.35, c.sq + c.sqv * dt));
      const sq = air ? Math.min(1.18, c.sq + 0.1) : c.sq;
      const wide = 1 / Math.sqrt(sq);
      tilt.scale.set(wide, sq, wide);
      let bob = Math.abs(s) * 0.07 * w + Math.sin(c.t * 2.2) * 0.012, lean = 0.2 * w, roll = s * 0.13 * w, armUp = 0;
      if (mood === 'cheer') { bob = Math.abs(Math.sin(c.t * 7)) * 0.32; armUp = 1; roll = Math.sin(c.t * 7) * 0.1; }
      else if (mood === 'sad') { lean = 0.32; armUp = -0.3; }
      else if (mood === 'flail' || air) { armUp = 0.8; roll = Math.sin(c.t * 22) * (mood === 'flail' ? 0.25 : 0.05); }
      tilt.position.y = bob;
      tilt.rotation.set(lean, 0, roll);
      head.rotation.x = mood === 'sad' ? 0.35 : -lean * 0.5 + Math.sin(c.t * 1.3) * 0.03;
      head.rotation.z = Math.sin(c.t * 0.9 + c.phase) * 0.04;
      feet[0].position.set(-0.17, 0.1 + Math.max(0, co) * 0.12 * w + (air ? 0.12 : 0), 0.05 + s * 0.2 * w);
      feet[1].position.set(0.17, 0.1 + Math.max(0, -co) * 0.12 * w + (air ? 0.12 : 0), 0.05 - s * 0.2 * w);
      arms[0].position.set(-0.41 - armUp * 0.06, 0.6 + armUp * 0.34, 0.02 - s * 0.16 * w);
      arms[1].position.set(0.41 + armUp * 0.06, 0.6 + armUp * 0.34 * (mood === 'flail' ? Math.sin(c.t * 20) : 1), 0.02 + s * 0.16 * w);
      c.blink -= dt;
      const shut = c.blink < 0.12 || mood === 'cheer';
      if (c.blink < 0) c.blink = 1.5 + Math.random() * 3.5;
      for (const e of eyes) e.scale.y = shut ? (mood === 'cheer' ? 0.35 : 0.12) : 1;
    },
  };
  return c;
}
