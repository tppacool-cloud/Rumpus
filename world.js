// The shared 3D kit: renderer, light, sky, sea, toy props and particle effects.
import * as THREE from './three.bundle.js';
import { RoundedBoxGeometry } from './three.bundle.js';
export { THREE, RoundedBoxGeometry };

// Twelve toy-paint colours, one per player.
export const PALETTE = ['#E8474C', '#F58B2A', '#F6C624', '#8CCB3F', '#2FA866', '#1FB8AC',
  '#3FA9F5', '#4F6BEA', '#9461E0', '#F26FAE', '#A8754A', '#56627A'];
export const COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Teal', 'Sky', 'Blue', 'Purple', 'Pink', 'Brown', 'Slate'];

const mats = new Map();
// One shared material per colour and finish.
export function mat(color, rough = 0.62, extra) {
  const key = color + '|' + rough + '|' + (extra ? JSON.stringify(extra) : '');
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0 }, extra)); mats.set(key, m); }
  return m;
}
const geos = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  cone: new THREE.ConeGeometry(1, 1, 16),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  box: new THREE.BoxGeometry(1, 1, 1),
};
export const G = geos;
// Quick mesh from a shared shape: m('sphere', '#fff', [sx,sy,sz], [x,y,z], [rx,ry,rz]).
export function m(shape, color, s = [1, 1, 1], p = [0, 0, 0], r, rough) {
  const o = new THREE.Mesh(geos[shape], typeof color === 'string' ? mat(color, rough) : color);
  o.scale.set(s[0], s[1], s[2]);
  o.position.set(p[0], p[1], p[2]);
  if (r) o.rotation.set(r[0], r[1], r[2]);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

export function makeRenderer(canvas, quality) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 2));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = quality !== 'low';
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

// Sky gradient, warm sun, soft fill, sea and drifting clouds. Returns { update(t) }.
export function makeWorld(scene) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#3E9FE6');
  grad.addColorStop(0.45, '#8FD3F2');
  grad.addColorStop(0.72, '#D9F1F0');
  grad.addColorStop(1, '#FFE6BF');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  scene.fog = new THREE.Fog('#CDEDEE', 46, 130);

  const hemi = new THREE.HemisphereLight('#DDF2FF', '#F2C58E', 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFEFD2', 3.1);
  sun.position.set(9, 17, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 50;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);

  // sea
  const SEA_Y = -3.2;
  const sea = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: '#25BFC4', roughness: 0.22, metalness: 0.05 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  scene.add(sea);
  // lazy glints on the water
  const glints = [];
  const glintMat = new THREE.MeshBasicMaterial({ color: '#E9FFFB', transparent: true, opacity: 0.5, fog: true });
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 60;
    const q = new THREE.Mesh(geos.box, glintMat);
    q.scale.set(1.2 + Math.random() * 2.6, 0.01, 0.12);
    q.position.set(Math.cos(a) * d, SEA_Y + 0.02, Math.sin(a) * d - 10);
    q.userData = { x: q.position.x, ph: Math.random() * 6, w: q.scale.x };
    scene.add(q); glints.push(q);
  }
  // clouds: clumps of soft balls
  const clouds = [];
  const cm = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: '#FFFFFF', emissiveIntensity: 0.25 });
  for (let i = 0; i < 9; i++) {
    const cl = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const b = new THREE.Mesh(geos.sphere, cm);
      const s = 1.6 + Math.random() * 1.8;
      b.scale.set(s * 1.3, s * 0.8, s);
      b.position.set((k - n / 2) * 2.1, Math.random() * 0.8, Math.random() * 1.4);
      cl.add(b);
    }
    cl.position.set(-70 + i * 17 + Math.random() * 6, 6 + Math.random() * 13, -38 - Math.random() * 30);
    scene.add(cl); clouds.push(cl);
  }
  return {
    SEA_Y, sun, hemi,
    update(t, dt) {
      for (const q of glints) {
        q.position.x = q.userData.x + Math.sin(t * 0.3 + q.userData.ph) * 1.5;
        q.scale.x = q.userData.w * (0.6 + 0.4 * Math.sin(t * 0.8 + q.userData.ph));
      }
      for (const cl of clouds) { cl.position.x += dt * 0.5; if (cl.position.x > 85) cl.position.x = -85; }
    },
  };
}

// ---------- toy props ----------
export function tree(h = 1) {
  const g = new THREE.Group();
  g.add(m('cyl', '#B9824F', [0.16 * h, 1.1 * h, 0.16 * h], [0, 0.55 * h, 0]));
  const greens = ['#3FAE6A', '#5CC47C', '#2F9A5C'];
  g.add(m('sphere', greens[0], [0.85 * h, 0.8 * h, 0.85 * h], [0, 1.55 * h, 0]));
  g.add(m('sphere', greens[1], [0.6 * h, 0.58 * h, 0.6 * h], [0.45 * h, 1.3 * h, 0.2 * h]));
  g.add(m('sphere', greens[2], [0.55 * h, 0.52 * h, 0.55 * h], [-0.45 * h, 1.35 * h, -0.1 * h]));
  return g;
}
export function pine(h = 1) {
  const g = new THREE.Group();
  g.add(m('cyl', '#A8703F', [0.13 * h, 0.6 * h, 0.13 * h], [0, 0.3 * h, 0]));
  g.add(m('cone', '#2F9A5C', [0.75 * h, 1.0 * h, 0.75 * h], [0, 1.0 * h, 0]));
  g.add(m('cone', '#3FAE6A', [0.58 * h, 0.9 * h, 0.58 * h], [0, 1.55 * h, 0]));
  g.add(m('cone', '#5CC47C', [0.4 * h, 0.75 * h, 0.4 * h], [0, 2.05 * h, 0]));
  return g;
}
export function lamp(color = '#FFD36B') {
  const g = new THREE.Group();
  g.add(m('cyl', '#6B4A8C', [0.07, 2.2, 0.07], [0, 1.1, 0]));
  g.add(m('cyl', '#6B4A8C', [0.2, 0.1, 0.2], [0, 0.05, 0]));
  const bulb = new THREE.Mesh(geos.sphere, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 }));
  bulb.scale.set(0.26, 0.3, 0.26);
  bulb.position.y = 2.4;
  g.add(bulb);
  g.add(m('cone', '#6B4A8C', [0.3, 0.16, 0.3], [0, 2.72, 0]));
  return g;
}
// A string of little flags between two points.
export function bunting(a, b, n = 9, sag = 0.7) {
  const g = new THREE.Group();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3));
  tri.computeVertexNormals();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const f = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: PALETTE[(i * 5) % 12], roughness: 0.7, side: THREE.DoubleSide }));
    f.position.lerpVectors(a, b, t);
    f.position.y -= Math.sin(t * Math.PI) * sag;
    f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    f.castShadow = true;
    g.add(f);
  }
  return g;
}
export function crate(s = 0.8, color = '#E2A458') {
  const b = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 3, s * 0.12), mat(color, 0.8));
  b.castShadow = true; b.receiveShadow = true;
  return b;
}

// Name tag that floats above a character.
export function nameTag(name, color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = '800 54px Nunito, "Trebuchet MS", sans-serif';
  g.font = font;
  const w = Math.ceil(g.measureText(name).width) + 96;
  c.width = w; c.height = 84;
  g.font = font;
  g.fillStyle = 'rgba(43,33,64,0.86)';
  g.beginPath(); g.roundRect(2, 2, w - 4, 80, 40); g.fill();
  g.fillStyle = color;
  g.beginPath(); g.arc(40, 42, 15, 0, 7); g.fill();
  g.fillStyle = '#FFFFFF';
  g.textBaseline = 'middle';
  g.fillText(name, 66, 45);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(w / 84 * 0.42, 0.42, 1);
  sp.renderOrder = 10;
  return sp;
}

// ---------- particles ----------
export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 40);
  }
  // A burst of little balls (splash, confetti, dust).
  burst(pos, color, n = 12, o = {}) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(o.flat ? geos.box : geos.sphere, mat(Array.isArray(color) ? color[i % color.length] : color, 0.6));
      const s = (o.size || 0.14) * (0.6 + Math.random() * 0.8);
      p.scale.set(s, o.flat ? s * 0.15 : s, o.flat ? s * 1.6 : s);
      p.position.copy(pos);
      const a = Math.random() * Math.PI * 2, sp = (o.speed || 3) * (0.4 + Math.random());
      p.userData = {
        v: new THREE.Vector3(Math.cos(a) * sp, (o.up || 5) * (0.5 + Math.random() * 0.7), Math.sin(a) * sp),
        life: (o.life || 0.9) * (0.7 + Math.random() * 0.6), g: o.gravity ?? 14, s, spin: o.flat ? (Math.random() - 0.5) * 12 : 0, floor: o.floor,
      };
      this.scene.add(p); this.live.push(p);
    }
  }
  // A flat ring that grows and fades (ripple, landing puff).
  ring(pos, color = '#FFFFFF', size = 2, life = 0.7) {
    const r = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    r.position.copy(pos);
    r.userData = { ring: true, life, max: life, size };
    this.scene.add(r); this.live.push(r);
  }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i], u = p.userData;
      u.life -= dt;
      if (u.ring) {
        const k = 1 - u.life / u.max;
        p.scale.setScalar(0.2 + k * u.size);
        p.material.opacity = 0.85 * (1 - k);
      } else {
        u.v.y -= u.g * dt;
        p.position.addScaledVector(u.v, dt);
        if (u.floor != null && p.position.y < u.floor) { p.position.y = u.floor; u.v.y *= -0.3; u.v.x *= 0.6; u.v.z *= 0.6; }
        if (u.spin) { p.rotation.x += u.spin * dt; p.rotation.z += u.spin * 0.7 * dt; }
        const k = Math.min(1, u.life * 4);
        p.scale.set(u.s * k, (u.spin ? u.s * 0.15 : u.s) * k, (u.spin ? u.s * 1.6 : u.s) * k);
      }
      if (u.life <= 0) {
        this.scene.remove(p);
        if (u.ring) p.material.dispose();
        this.live.splice(i, 1);
      }
    }
  }
  clear() { for (const p of this.live) this.scene.remove(p); this.live.length = 0; }
}

export function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
