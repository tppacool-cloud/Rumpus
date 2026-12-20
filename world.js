// The shared 3D kit: renderer, glow, sky, light, water, moods, textures, materials and particles.
import * as THREE from './three.bundle.js?v=3';
import { RoundedBoxGeometry, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, mergeGeometries } from './three.bundle.js?v=3';
export { THREE, RoundedBoxGeometry, mergeGeometries };

// Twelve toy-paint colours, one per player.
export const PALETTE = ['#E8474C', '#F58B2A', '#F6C624', '#8CCB3F', '#2FA866', '#1FB8AC',
  '#3FA9F5', '#4F6BEA', '#9461E0', '#F26FAE', '#A8754A', '#56627A'];
export const COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Teal', 'Sky', 'Blue', 'Purple', 'Pink', 'Brown', 'Slate'];
export const SEA_Y = -3.2;

// ---------- materials ----------
const mats = new Map();
// One shared material per colour and finish.
export function mat(color, rough = 0.62, extra) {
  const key = color + '|' + rough + '|' + (extra ? JSON.stringify(extra) : '');
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0 }, extra)); mats.set(key, m); }
  return m;
}
// A material that gives off light (lamps, lava, stars). It blooms on the TV.
export function glowMat(color, k = 1.2) { return mat(color, 0.4, { emissive: color, emissiveIntensity: k }); }

// ---------- painted textures (drawn once on a canvas, tinted by the material colour) ----------
const texs = new Map();
function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
const DRAW = {
  speckle(g, S, r) {
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.03})`; g.beginPath(); g.arc(r() * S, r() * S, 10 + r() * 26, 0, 7); g.fill(); }
    for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.03 + r() * 0.06})` : `rgba(255,255,255,${0.1 + r() * 0.2})`; g.beginPath(); g.arc(r() * S, r() * S, 0.8 + r() * 2.4, 0, 7); g.fill(); }
  },
  sand(g, S, r) {
    DRAW.speckle(g, S, r);
    g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 3;
    for (let y = 8; y < S; y += 21) { g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin((x / S) * Math.PI * 4 + y) * 4); g.stroke(); }
  },
  planks(g, S, r) {
    const n = 6, h = S / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.1})`; g.fillRect(0, i * h, S, h);
      g.fillStyle = 'rgba(0,0,0,0.05)'; for (let k = 0; k < 5; k++) g.fillRect(0, i * h + 4 + r() * (h - 8), S, 1);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, i * h, S, 2.5);
      const x = r() * S; g.fillRect(x, i * h, 2.5, h);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.arc((x + 60 + r() * 120) % S, i * h + h / 2, 2.5, 0, 7); g.fill();
    }
  },
  bricks(g, S, r) {
    const rows = 6, h = S / rows;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 4; i++) {
      const w = S / 3, x = i * w + (j % 2 ? w / 2 : 0);
      g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(x, j * h, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3; g.strokeRect(x, j * h, w, h);
    }
  },
  cobble(g, S, r) {
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      const x = (i + 0.5 + (j % 2) * 0.5) * (S / 7) + (r() - 0.5) * 8, y = (j + 0.5) * (S / 7) + (r() - 0.5) * 8, v = 225 + r() * 30;
      g.fillStyle = `rgb(${v},${v},${v})`;
      for (const dx of [0, -S, S]) { g.beginPath(); g.ellipse(x + dx, y, S / 16.5 + r() * 2, S / 18 + r() * 2, r() * 3, 0, 7); g.fill(); }
    }
  },
  tiles(g, S) { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.strokeRect(i * S / 4, -5, 0.01, S + 10); g.strokeRect(-5, i * S / 4, S + 10, 0.01); } },
  mow(g, S, r) { g.fillStyle = 'rgba(0,0,0,0.085)'; g.fillRect(0, 0, S / 2, S); DRAW.speckle(g, S, r); },
  ice(g, S, r) {
    g.strokeStyle = 'rgba(40,90,160,0.16)'; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.4})`; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 2, 0, 7); g.fill(); }
  },
  stripes(g, S, r, a, b) { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * S / 8, 0, S / 8 + 1, S); } },
  checker(g, S, r, a, b) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? b : a; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); } },
};
export function tex(kind, a, b) {
  const key = kind + (a || '') + (b || '');
  let t = texs.get(key);
  if (!t) {
    const c = document.createElement('canvas'), S = 256;
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, S, S);
    DRAW[kind](g, S, rng(kind.length * 7 + 3), a, b);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    texs.set(key, t);
  }
  return t;
}
// A textured material. rep = how many times the picture repeats per unit of UV.
export function matT(color, kind, rep = 1, rough = 0.8, a, b, repY) {
  const key = ['T', color, kind, rep, rough, a, b, repY].join('|');
  let m = mats.get(key);
  if (!m) {
    const t = tex(kind, a, b).clone();
    t.repeat.set(rep, repY || rep); t.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ color, map: t, roughness: rough });
    mats.set(key, m);
  }
  return m;
}
// Give a flat-lying shape UVs measured in world units (one picture every 4 units), so textures never stretch.
export function uvw(geo, s = 0.25) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * s; uv[i * 2 + 1] = p.getZ(i) * s; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

const geos = {
  sphere: new THREE.SphereGeometry(1, 28, 20),
  cone: new THREE.ConeGeometry(1, 1, 20),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  box: new THREE.BoxGeometry(1, 1, 1),
  rock: new THREE.DodecahedronGeometry(1, 0),
  ico: new THREE.IcosahedronGeometry(1, 1),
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

// ---------- moods: the sky, light and water of each place ----------
// sky top/mid/bottom, sun (colour, strength, direction), hemisphere light, fog, water (deep, shallow, foam), glow amount
const MOODS = {
  day: { sky: ['#2A86DE', '#86CFF4', '#E6F6FF'], sun: ['#FFEFD2', 3.0, [9, 17, 8]], hemi: ['#DDF2FF', '#EBC896', 1.0], fog: ['#CFEFF0', 55, 170], sea: ['#12A5B8', '#4FDCD2', '#F4FFFC', 0.55], bloom: 0.16, cloud: '#FFFFFF', env: 0.55 },
  morning: { sky: ['#4E9BE6', '#BFE3F4', '#FFE3C2'], sun: ['#FFE2B8', 2.9, [-11, 13, 9]], hemi: ['#E6F4FF', '#F3C9A0', 1.0], fog: ['#E4F1EE', 50, 160], sea: ['#1DA3B0', '#62DCCB', '#FFFFFF', 0.55], bloom: 0.18, cloud: '#FFF6EA', env: 0.55 },
  sunset: { sky: ['#3B3F9E', '#F2876B', '#FFD27A'], sun: ['#FFB070', 3.2, [-10, 12, -4]], hemi: ['#C9B8F2', '#F0A070', 0.9], fog: ['#F2B59A', 45, 150], sea: ['#27408F', '#6E78D0', '#FFE4CC', 0.42], bloom: 0.3, cloud: '#FFC7A8', env: 0.6, sunSize: 2.2 },
  dusk: { sky: ['#1F2466', '#7A4E9E', '#F29C7A'], sun: ['#FFB48A', 2.2, [12, 7, 5]], hemi: ['#A9A4E8', '#B07A8A', 0.95], fog: ['#8E6FA8', 42, 140], sea: ['#252A70', '#8A5AA8', '#FFD9C0', 0.4], bloom: 0.32, cloud: '#C98FB5', env: 0.6, stars: 0.5 },
  night: { sky: ['#070B24', '#16245A', '#34488A'], sun: ['#CFDCFF', 2.5, [-9, 15, 7]], hemi: ['#8FA6F0', '#4A5A8A', 1.3], fog: ['#1A2A5E', 40, 140], sea: ['#0B1540', '#27459A', '#BFD6FF', 0.4], bloom: 0.4, cloud: '#33437F', env: 0.7, stars: 1, sunSize: 2.6 },
  spooky: { sky: ['#0A1420', '#1C3A44', '#3F6E5E'], sun: ['#D2FFE9', 2.4, [8, 14, -7]], hemi: ['#86D2C0', '#4A3E6E', 1.3], fog: ['#1D3A3E', 28, 95], sea: ['#0C1E2E', '#1F5A5E', '#BFFFE8', 0.35], bloom: 0.4, cloud: '#284650', env: 0.65, stars: 0.6, sunSize: 3.2 },
  arctic: { sky: ['#081638', '#1F5A8E', '#9FE8D8'], sun: ['#E4F2FF', 2.3, [8, 14, 9]], hemi: ['#A8D8FF', '#5A86B8', 1.05], fog: ['#3F7FA8', 45, 150], sea: ['#0F3A66', '#2F86B8', '#EAF8FF', 0.45], bloom: 0.34, cloud: '#5E8FB8', env: 0.8, stars: 0.8, sunSize: 2 },
  winter: { sky: ['#6FA9E0', '#CFE6F6', '#FFFFFF'], sun: ['#FFF3E0', 2.7, [-9, 15, 8]], hemi: ['#EAF4FF', '#BFD6EE', 1.15], fog: ['#E6F1FA', 45, 150], sea: ['#3F8FC0', '#8FD0E8', '#FFFFFF', 0.6], bloom: 0.2, cloud: '#FFFFFF', env: 0.7 },
  lava: { sky: ['#0C0608', '#2E0F18', '#7A2418'], sun: ['#FFC8A0', 2.2, [6, 16, 7]], hemi: ['#A88A92', '#C8501E', 0.8], fog: ['#2A0C0C', 36, 110], sea: ['#4A0A04', '#D8420A', '#FFB42A', 0.85, 0.75], bloom: 0.42, cloud: null, env: 0.45, fall: 'lava', sunSize: 0.01 },
  studio: { sky: ['#05040C', '#120F26', '#241C44'], sun: ['#FFF4E6', 2.6, [4, 18, 9]], hemi: ['#8A84C8', '#3A2C5E', 0.75], fog: ['#0C0A1C', 40, 120], ground: ['#17132E', 0.25], bloom: 0.5, cloud: null, env: 0.5, fall: 'pit', sunSize: 0.01 },
  circus: { sky: ['#3A1420', '#7A2A2A', '#C2562E'], sun: ['#FFF0D8', 2.7, [5, 18, 8]], hemi: ['#FFD9B0', '#8A4A3A', 1.0], fog: ['#5A1E1E', 40, 120], ground: ['#C89A5A', 0.9, 'speckle'], bloom: 0.26, cloud: null, env: 0.6, fall: 'pit', sunSize: 0.01 },
  desk: { sky: ['#D9C7B0', '#EFE2CF', '#FFF6E6'], sun: ['#FFF1DC', 2.9, [-8, 17, 9]], hemi: ['#FFF6EA', '#D9B48A', 1.0], fog: ['#F3E8D8', 60, 170], ground: ['#C48E57', 0.6, 'planks', 0.25], bloom: 0.15, cloud: null, env: 0.6, fall: 'pit', sunSize: 0.01 },
  desert: { sky: ['#3F97E0', '#A9DAF2', '#FFE4B0'], sun: ['#FFF0CC', 3.3, [3, 19, 6]], hemi: ['#E6F2FF', '#F2B878', 1.0], fog: ['#F5DDB5', 50, 170], ground: ['#E6B877', 0.95, 'sand', 0.5], bloom: 0.2, cloud: '#FFFFFF', env: 0.55, fall: 'pit' },
};

// Sky, sun, soft fill, water, clouds, glow. Returns the world object the games talk to.
export function makeWorld(scene, canvas, camera, quality) {
  const low = quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // --- sky dome ---
  const skyU = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: { value: 0 }, uSunSize: { value: 1 } };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMid, uBot, uSunDir, uSunCol; uniform float uStars, uTime, uSunSize; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(uBot, uMid, smoothstep(-0.06, 0.26, h)); c = mix(c, uTop, smoothstep(0.2, 0.85, h));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        c += uSunCol * (smoothstep(1.0 - 0.0016 * uSunSize, 1.0 - 0.0011 * uSunSize, s) * 1.6 + pow(s, 14.0) * 0.16 * min(uSunSize, 1.0));
        if (uStars > 0.0) { vec3 q = floor(d * 170.0); float st = step(0.9975, hash(q)); c += vec3(st * (0.55 + 0.45 * sin(uTime * 2.0 + hash(q + 1.0) * 40.0)) * uStars) * smoothstep(0.02, 0.3, h); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -100;
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, skyMat));
  let envRT = null;

  scene.fog = new THREE.Fog('#CDEDEE', 46, 130);
  const hemi = new THREE.HemisphereLight('#DDF2FF', '#F2C58E', 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFEFD2', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#BFD9FF', 0.5); // a cool light from behind lifts shapes off the background
  scene.add(rim);
  let sunDir = new THREE.Vector3(9, 17, 8).normalize(), shadowR = 15;
  function shadow(r = 15, cx = 0, cz = 0) {
    shadowR = r;
    const sc = sun.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 90;
    sc.updateProjectionMatrix();
    sun.target.position.set(cx, 0, cz);
    sun.position.copy(sunDir).multiplyScalar(40).add(sun.target.position);
  }

  // --- water (or lava): moving streaks painted by the shader ---
  const seaU = { uTime: { value: 0 }, uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uFoamK: { value: 0.5 }, uGlow: { value: 0 } };
  const seaMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.34, metalness: 0.0 });
  seaMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, seaU);
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vW; uniform float uTime, uFoamK, uGlow; uniform vec3 uDeep, uShal, uFoam;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vW.xz * 0.36; float t = uTime;
        float n = sin(p.x * 1.7 + t * 0.6 + sin(p.y * 1.3 - t * 0.4) * 1.6) + sin(p.y * 2.1 - t * 0.5 + sin(p.x * 0.9 + t * 0.3) * 1.9) + sin((p.x + p.y) * 1.2 + t * 0.7);
        float streak = smoothstep(0.972, 0.999, abs(sin(n * 1.35 + 0.6)));
        vec2 q = vW.xz * 0.83 + vec2(t * 0.11, -t * 0.07);
        float glint = smoothstep(0.9, 1.0, sin(q.x * 2.3 + sin(q.y * 1.9 + t * 0.5) * 1.4) * sin(q.y * 2.7 - sin(q.x * 1.6 - t * 0.4) * 1.2));
        float near = 1.0 - smoothstep(26.0, 95.0, length(vW.xz - cameraPosition.xz));
        diffuseColor.rgb = mix(mix(uDeep, uShal, smoothstep(-2.4, 2.8, n)), uFoam, (streak * 0.85 + glint * 0.35) * uFoamK * near);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  const sea = new THREE.Mesh(new THREE.CircleGeometry(220, 48), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; sea.receiveShadow = true;
  scene.add(sea);
  // some places stand on solid ground instead (a desk, a studio floor, desert sand)
  const ground = new THREE.Mesh(uvw(new THREE.CircleGeometry(220, 48).rotateX(-Math.PI / 2)), new THREE.MeshStandardMaterial());
  ground.position.y = SEA_Y; ground.receiveShadow = true; ground.visible = false;
  scene.add(ground);

  // --- clouds: clumps of soft balls ---
  const clouds = [], cm = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: '#FFFFFF', emissiveIntensity: 0.22 });
  for (let i = 0; i < 11; i++) {
    const cl = new THREE.Group(), n = 4 + Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++) {
      const b = new THREE.Mesh(geos.sphere, cm), s = 1.8 + Math.random() * 2.2;
      b.scale.set(s * 1.35, s * 0.8, s);
      b.position.set((k - n / 2) * 2.3, Math.random() * 0.9 + Math.sin((k / (n - 1)) * Math.PI) * 1.1, Math.random() * 1.6);
      cl.add(b);
    }
    cl.position.set(-90 + i * 17 + Math.random() * 6, 9 + Math.random() * 15, -46 - Math.random() * 40);
    scene.add(cl); clouds.push(cl);
  }

  // --- drifting specks: snow, embers, fireflies, petals, dust ---
  const dotC = document.createElement('canvas'); dotC.width = dotC.height = 64;
  { const g = dotC.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const dotTex = new THREE.CanvasTexture(dotC);
  const MOTES = { snow: ['#FFFFFF', 0.22, 0, 220], ember: ['#FF9A3A', 0.2, 1, 130], firefly: ['#E8FF8A', 0.24, 1, 70], petal: ['#FFB7CE', 0.24, 0, 110], dust: ['#FFF2D0', 0.12, 1, 90], leaf: ['#F2A03A', 0.24, 0, 70] };
  let motes = null;
  function setMotes(kind) {
    if (motes) { scene.remove(motes); motes.geometry.dispose(); motes.material.dispose(); motes = null; }
    if (!kind || low) return;
    const [color, size, add, n] = MOTES[kind], pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 44; pos[i * 3 + 1] = Math.random() * 14 - 2; pos[i * 3 + 2] = (Math.random() - 0.5) * 36 - 3; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color, size: size * (add ? 1.6 : 1), transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: add ? 1 : 0.9, fog: false }));
    motes.userData.kind = kind; motes.frustumCulled = false;
    scene.add(motes);
  }
  function moveMotes(t, dt) {
    const a = motes.geometry.attributes.position, p = a.array, k = motes.userData.kind;
    for (let i = 0; i < a.count; i++) {
      const j = i * 3, r = (i * 0.618) % 1;
      if (k === 'snow') { p[j + 1] -= (0.9 + r) * dt; p[j] += Math.sin(t * 0.8 + i) * 0.4 * dt; }
      else if (k === 'ember') { p[j + 1] += (0.7 + r * 1.3) * dt; p[j] += Math.sin(t * 1.3 + i) * 0.5 * dt; }
      else if (k === 'firefly') { p[j] += Math.sin(t * 0.6 + i * 1.7) * 0.6 * dt; p[j + 1] += Math.cos(t * 0.9 + i) * 0.35 * dt; p[j + 2] += Math.cos(t * 0.5 + i * 2.3) * 0.6 * dt; }
      else if (k === 'dust') { p[j + 1] += Math.sin(t * 0.4 + i) * 0.12 * dt + 0.05 * dt; p[j] += Math.cos(t * 0.3 + i) * 0.15 * dt; }
      else { p[j + 1] -= (0.5 + r * 0.6) * dt; p[j] += (0.5 + Math.sin(t + i) * 0.7) * dt; }
      if (p[j + 1] < -3) { p[j + 1] = 12; } else if (p[j + 1] > 12.5) { p[j + 1] = -2.5; }
      if (p[j] > 22) p[j] = -22;
    }
    a.needsUpdate = true;
    if (k === 'firefly') motes.material.opacity = 0.65 + 0.35 * Math.sin(t * 3);
  }

  // --- glow and a soft dark edge on the finished picture ---
  let composer = null, bloom = null, post = !low;
  if (!low) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.42, 0.95);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
          c.rgb = mix(vec3(l), c.rgb, 1.1); c.rgb = (c.rgb - 0.5) * 1.04 + 0.5;
          float v = smoothstep(0.95, 0.3, length((vUv - 0.5) * vec2(1.0, 0.82))); c.rgb *= mix(0.72, 1.0, v); gl_FragColor = c; }`,
    }));
  }

  const world = {
    SEA_Y, sun, hemi, sea, renderer, fall: 'water', name: '',
    shadow, motes: setMotes,
    // Switch to another place. over = a few values to change for one game.
    mood(name, over) {
      const M = Object.assign({}, MOODS[name] || MOODS.day, over);
      world.name = name; world.fall = M.fall || 'water';
      skyU.uTop.value.set(M.sky[0]); skyU.uMid.value.set(M.sky[1]); skyU.uBot.value.set(M.sky[2]);
      sunDir.set(...M.sun[2]).normalize();
      skyU.uSunDir.value.copy(sunDir); skyU.uSunCol.value.set(M.sun[0]); skyU.uStars.value = M.stars || 0; skyU.uSunSize.value = M.sunSize || 1;
      sun.color.set(M.sun[0]); sun.intensity = M.sun[1];
      rim.position.set(-sunDir.x * 30, 14, -sunDir.z * 30); rim.color.set(M.hemi[0]); rim.intensity = 0.55;
      hemi.color.set(M.hemi[0]); hemi.groundColor.set(M.hemi[1]); hemi.intensity = M.hemi[2];
      scene.fog.color.set(M.fog[0]); scene.fog.near = M.fog[1]; scene.fog.far = M.fog[2];
      sea.visible = !M.ground; ground.visible = !!M.ground;
      ground.position.y = M.groundY == null ? SEA_Y : M.groundY;
      if (M.ground) {
        let map = null;
        if (M.ground[2]) { map = tex(M.ground[2]).clone(); map.repeat.set(M.ground[3] || 1, M.ground[3] || 1); map.needsUpdate = true; }
        if (ground.material.map) ground.material.map.dispose();
        ground.material.dispose();
        ground.material = new THREE.MeshStandardMaterial({ color: M.ground[0], roughness: M.ground[1], map });
      } else { seaU.uDeep.value.set(M.sea[0]); seaU.uShal.value.set(M.sea[1]); seaU.uFoam.value.set(M.sea[2]); seaU.uFoamK.value = M.sea[3]; seaU.uGlow.value = M.sea[4] || 0; }
      for (const c of clouds) c.visible = !!M.cloud;
      if (M.cloud) { cm.color.set(M.cloud); cm.emissive.set(M.cloud); }
      if (bloom) bloom.strength = M.bloom;
      scene.environmentIntensity = M.env;
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(envScene, 0.03);
      scene.environment = envRT.texture;
      setMotes(M.motes || null);
      shadow(15);
    },
    update(t, dt) {
      skyU.uTime.value = t; seaU.uTime.value = t;
      sky.position.copy(camera.position);
      for (const cl of clouds) { cl.position.x += dt * 0.5; if (cl.position.x > 100) cl.position.x = -100; }
      if (motes) moveMotes(t, dt);
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
    },
    render() { if (composer && post) composer.render(); else renderer.render(scene, camera); },
    // Called when the TV cannot keep up: 1 = fewer pixels, 2 = no glow pass, 3 = cheaper shadows.
    cheaper(step) {
      if (step === 1) renderer.setPixelRatio(1);
      else if (step === 2) post = false;
      else { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      world.resize(window.innerWidth, window.innerHeight);
    },
  };
  world.mood('day');
  return world;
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false }));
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
  // A burst of little balls (splash, confetti, dust). o.glow makes them shine.
  burst(pos, color, n = 12, o = {}) {
    for (let i = 0; i < n; i++) {
      const c = Array.isArray(color) ? color[i % color.length] : color;
      const p = new THREE.Mesh(o.flat ? geos.box : geos.sphere, o.glow ? glowMat(c, 1.6) : mat(c, 0.6));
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
  // What happens where something drops out of the arena: a splash, a lava flare or a puff.
  fall(pos, kind, color) {
    const p = new THREE.Vector3(pos.x, SEA_Y + 0.1, pos.z);
    if (kind === 'lava') { this.burst(p, ['#FFD23A', '#FF7A1A', color || '#FF4A1A'], 20, { speed: 3.2, up: 8, size: 0.2, glow: true }); this.ring(p, '#FFD23A', 4, 0.9); }
    else if (kind === 'pit') { this.burst(p, ['#FFFFFF', '#FFE27A', color || '#FFFFFF'], 16, { speed: 3, up: 6, size: 0.22, gravity: 9 }); this.ring(p, '#FFFFFF', 3, 0.6); }
    else { this.burst(p, ['#FFFFFF', '#BFF3F1', color || '#FFFFFF'], 18, { speed: 3.4, up: 7, size: 0.2 }); this.ring(p, '#FFFFFF', 4, 1); this.ring(p, '#FFFFFF', 2.2, 0.6); }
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
  clear() { for (const p of this.live) { this.scene.remove(p); if (p.userData.ring) p.material.dispose(); } this.live.length = 0; }
}

export function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
