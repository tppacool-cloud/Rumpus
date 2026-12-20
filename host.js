// RUMPUS! on the TV: runs the whole 3D game. Phones only send their controls.
import { THREE, RoundedBoxGeometry, makeWorld, Fx, PALETTE, nameTag, mat } from './world.js';
import { makeChar } from './chars.js';
import * as Sets from './sets.js';
import TileDrop from './game-tiledrop.js';
import SetA from './games-a.js';
import SetB from './games-b.js';
import SetC from './games-c.js';
import SetD from './games-d.js';

const GAMES = [TileDrop, ...SetA, ...SetB, ...SetC, ...SetD];
const LENGTHS = [4, 6, 8, 12, GAMES.length];
const qs = new URLSearchParams(location.search);
const SPEED = Number(qs.get('speed')) || 1; // only for testing
const POINTS = [100, 80, 65, 55, 45, 40, 35, 30, 25, 20, 15, 10];
const BOT_NAMES = ['Biscuit', 'Pickle', 'Noodle', 'Mango', 'Pepper', 'Waffle', 'Peanut', 'Olive', 'Toffee', 'Sprout', 'Pumpkin', 'Cocoa'];
const AMBIENT = { day: 'sea', morning: 'sea', sunset: 'sea', dusk: 'night', night: 'night', spooky: 'night', arctic: 'wind', winter: 'wind', lava: 'rumble', studio: 'crowd', circus: 'crowd', desk: '', desert: 'wind' };
const $ = (id) => document.getElementById(id);
const Sfx = window.Sfx || { play() {}, unlock() {}, ambience() {} };
const sfx = (n, o) => Sfx.play(n, o);
const esc = Net.esc;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.6, 420);
const world = makeWorld(scene, $('gl'), camera, qs.get('gfx'));
const fx = new Fx(scene);
const actors = new THREE.Group();
scene.add(actors);

// ---------- camera ----------
const cam = { pos: new THREE.Vector3(0, 12, 24), look: new THREE.Vector3(), tp: new THREE.Vector3(0, 12, 24), tl: new THREE.Vector3(), rate: 2.2, shake: 0 };
function camTo(pos, look, snapFrom) {
  cam.tp.fromArray(pos); cam.tl.fromArray(look);
  if (snapFrom === true) { cam.pos.copy(cam.tp); cam.look.copy(cam.tl); }
  else if (snapFrom) { cam.pos.fromArray(snapFrom); cam.look.copy(cam.tl); }
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  world.resize(w, h);
  camera.aspect = w / h;
  // keep the same width in view on windows that are not 16:9
  const base = Math.tan((34 * Math.PI) / 360);
  camera.fov = (Math.atan(base * Math.max(1, (16 / 9) / camera.aspect)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- the lobby island ----------
const lobby = new THREE.Group(), podium = new THREE.Group();
scene.add(lobby);
const lobbySet = Sets.lobby(lobby);
const ISLAND = 8.4; // how far a character can walk from the middle
[[0, 1.3, '#FFC83D'], [-1.6, 0.9, '#D5DCE8'], [1.6, 0.6, '#E59A5E']].forEach(([x, h, c]) => {
  const b = new THREE.Mesh(new RoundedBoxGeometry(1.5, h, 1.5, 3, 0.12), mat(c, 0.35, { metalness: 0.35 }));
  b.position.set(x, h / 2, 0); b.castShadow = b.receiveShadow = true; podium.add(b);
});
podium.visible = false;
lobby.add(podium);
const CAM_LOBBY = { pos: [-2.7, 9.4, 20.5], look: [-2.7, 0.6, -0.5] };
const CAM_FINAL = { pos: [1.6, 5.6, 16], look: [1.6, 1.9, 0] };

// ---------- players ----------
const players = new Map();
let captain = null, botSeq = 0, code = '', joinBase = location.origin;
let phase = 'title', pt = 0, T = 0, game = null, gameDef = null, stage = null, gameSet = null, gi = 0, playlist = [], results = null, confettiT = 0, fireT = 0, matchLen = 6, hudT = 0, busy = false;

const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(20,14,40,0.55)'); gr.addColorStop(0.6, 'rgba(20,14,40,0.32)'); gr.addColorStop(1, 'rgba(20,14,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const blobGeo = new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2);

function freeLook() {
  const used = new Set(real().map((p) => p.idx));
  let i = 0;
  while (used.has(i)) i++;
  return i % 12;
}
function addPlayer(id, name, bot, demo, look) {
  const idx = look == null ? freeLook() : look;
  const ch = makeChar(idx);
  const tag = nameTag(name, PALETTE[idx]);
  tag.position.y = 2.05; tag.visible = !demo;
  ch.root.add(tag);
  const blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.renderOrder = 2;
  ch.root.add(blob);
  const p = { id, name, idx, bot, demo, on: true, ch, tag, blob, pos: ch.root.position, vel: new THREE.Vector3(), vy: 0, ground: true, fy: 0, input: { x: 0, y: 0, a: 0 }, prevA: 0, score: 0, alive: true, yawT: 0, mood: '', playing: false, wander: { t: 0, x: 0, z: 0 } };
  const a = (idx / 12) * Math.PI * 2;
  p.pos.set(Math.sin(a) * 5.6, 0, Math.cos(a) * 5.6);
  p.yawT = a + Math.PI;
  actors.add(ch.root);
  players.set(id, p);
  if (phase === 'lobby') { fx.burst(p.pos.clone().setY(0.6), [PALETTE[idx], '#FFFFFF'], 14, { speed: 2.5, up: 4 }); fx.ring(p.pos.clone().setY(0.05), PALETTE[idx], 2.4, 0.5); sfx('join'); }
  else if (phase !== 'title') ch.root.visible = false; // joined mid-game: plays from the next one
  return p;
}
function removePlayer(id) {
  const p = players.get(id);
  if (!p) return;
  actors.remove(p.ch.root);
  p.tag.material.map.dispose(); p.tag.material.dispose(); p.blob.material.dispose();
  players.delete(id);
}
const real = () => [...players.values()].filter((p) => !p.demo);
function addBot() {
  if (real().length >= 12 || phase !== 'lobby') return;
  const used = new Set(real().map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot';
  addPlayer('bot' + ++botSeq, name, true);
  hud(); publish();
}
function removeBot() {
  if (phase !== 'lobby') return;
  const b = real().reverse().find((p) => p.bot);
  if (b) { removePlayer(b.id); sfx('pop'); hud(); publish(); }
}
function onRoster(msg) {
  captain = msg.cap;
  const ids = new Set(msg.players.map((p) => p.id));
  for (const rp of msg.players) {
    let p = players.get(rp.id);
    if (!p) {
      if (real().length >= 12) { const b = real().find((x) => x.bot); if (b) removePlayer(b.id); }
      p = addPlayer(rp.id, rp.name, false);
      if (phase === 'title') p.ch.root.visible = false;
    }
    p.on = rp.on;
    if (!rp.on) { p.input.x = p.input.y = p.input.a = 0; }
  }
  for (const p of real()) if (!p.bot && !ids.has(p.id) && (phase === 'lobby' || phase === 'title' || !p.playing)) removePlayer(p.id);
  hud(); publish();
}

// Walking about on the island (title screen, lobby and the end screen).
function roam(p, dt) {
  if (p.bot) {
    const w = p.wander;
    w.t -= dt;
    if (w.t <= 0) { w.t = 1.5 + Math.random() * 3.5; const a = Math.random() * 6.28, d = Math.random() * 7; w.x = Math.sin(a) * d; w.z = Math.cos(a) * d; w.still = Math.random() < 0.35; p.input.a = Math.random() < 0.25 ? 1 : 0; }
    else p.input.a = 0;
    const dx = w.x - p.pos.x, dz = w.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.4 && !w.still) { p.input.x = (dx / d) * 0.7; p.input.y = (-dz / d) * 0.7; } else { p.input.x = p.input.y = 0; }
  }
  const k = Math.min(1, (p.ground ? 12 : 3) * dt);
  p.vel.x += (p.input.x * 5 - p.vel.x) * k;
  p.vel.z += (-p.input.y * 5 - p.vel.z) * k;
  if (p.input.a && !p.prevA && p.ground) { p.vy = 7.4; p.ground = false; if (!p.demo) sfx('jump'); }
  p.prevA = p.input.a;
  p.vy -= 22 * dt;
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.pos.y += p.vy * dt;
  const d = Math.hypot(p.pos.x, p.pos.z);
  if (d > ISLAND) { p.pos.x *= ISLAND / d; p.pos.z *= ISLAND / d; }
  if (p.pos.y <= 0) { p.pos.y = 0; p.vy = 0; p.ground = true; }
  p.fy = 0;
  if (Math.hypot(p.vel.x, p.vel.z) > 0.6) p.yawT = Math.atan2(p.vel.x, p.vel.z);
}
function separate(list, r) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d >= r * 2 || d < 1e-4 || Math.abs(a.pos.y - b.pos.y) > 0.8) continue;
    const push = (r * 2 - d) / 2;
    a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push; b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
  }
}

// ---------- screen wipe between places ----------
function wipe(fn) {
  if (busy) return;
  busy = true;
  const el = $('wipe');
  el.className = 'in'; sfx('whoosh');
  setTimeout(() => {
    try { fn(); } catch (e) { console.error(e); }
    el.className = 'out'; sfx('whoosh2');
    setTimeout(() => { el.className = ''; busy = false; }, 520);
  }, 520);
}

// ---------- match flow ----------
function setPhase(p) { phase = p; pt = 0; hud(); publish(); }

function leaveTitle() {
  if (phase !== 'title' || busy) return;
  sfx('startup');
  wipe(() => {
    for (const p of [...players.values()]) if (p.demo) removePlayer(p.id); else p.ch.root.visible = true;
    camTo(CAM_LOBBY.pos, CAM_LOBBY.look, true);
    cam.rate = 2.2;
    document.body.classList.remove('title');
    setPhase('lobby');
    Sfx.ambience('sea');
  });
}
function startMatch(only) {
  if (phase !== 'lobby' || busy) return;
  if (players.size < 1) return toast('Someone needs to join first. Scan the code with a phone, or add a bot.');
  show('picker', false);
  const ok = GAMES.filter((d) => players.size >= (d.min || 1));
  if (only) playlist = [only];
  else if (qs.get('only')) playlist = qs.get('only').split(',').map((id) => GAMES.find((d) => d.id === id)).filter(Boolean);
  else if (qs.get('all')) playlist = GAMES.slice(Number(qs.get('from')) || 0);
  else {
    // a fresh random mix every match; the picks you just played come back last
    const mix = ok.map((d) => [Math.random() + (lastPlayed.includes(d.id) ? 1 : 0), d]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    playlist = mix.slice(0, Math.min(matchLen, mix.length));
    lastPlayed = playlist.map((d) => d.id);
  }
  playlist = playlist.filter((d) => players.size >= (d.min || 1));
  if (!playlist.length) return toast('That game needs at least two players.');
  gi = 0;
  for (const p of players.values()) p.score = 0;
  sfx('start');
  wipe(beginGame);
}
let lastPlayed = [];
function cycleLen() { if (phase !== 'lobby') return; matchLen = LENGTHS[(LENGTHS.indexOf(matchLen) + 1) % LENGTHS.length]; sfx('pop'); hud(); publish(); }
function clearStage() {
  if (stage) { scene.remove(stage); stage = null; }
  if (game) { try { game.dispose(); } catch (e) { console.error(e); } game = null; }
  gameSet = null;
  fx.clear();
  for (const p of players.values()) { p.pos.y = 0; p.vy = 0; p.ground = true; p.stun = 0; p.dashing = 0; p.mood = ''; p.fy = 0; p.ch.root.scale.setScalar(1); p.ch.root.rotation.set(0, 0, 0); }
}
function beginGame() {
  clearStage();
  gameDef = playlist[gi];
  lobby.visible = false;
  stage = new THREE.Group();
  scene.add(stage);
  const list = [...players.values()];
  for (const p of list) {
    // everyone starts each game with a clean slate, whatever the last game left behind
    Object.assign(p, { playing: true, alive: true, mood: '', stun: 0, dashing: 0, dashT: 0, prevA: 0, fy: 0, launched: false, ghost: false, team: null, carry: null, home: null, place: 0, keeper: false, ai: { t: 0, x: 0, z: 0, r: 0.15 + Math.random() * 0.4, n: 0 } });
    p.ch.root.visible = true; p.input.a = 0;
    if (p.bot) p.input.x = p.input.y = 0;
  }
  try {
    game = gameDef.create({
      stage, players: list, fx, sfx, world, refresh() { hud(); publish(); },
      cheer(k = 1) { if (gameSet && gameSet.cheer) gameSet.cheer(k); },
      shake(k = 0.3) { cam.shake = Math.max(cam.shake, k); },
      onOut(p) {
        p.ch.root.visible = false;
        net.send({ t: 'to', p: p.id, m: { out: 1 } });
        if (Math.random() < 0.5) sfx('ooh');
        hud(); publish();
      },
    });
  } catch (e) {
    // a game that cannot start is skipped, and nothing of it is left on screen
    console.error('Could not start ' + gameDef.id, e);
    clearStage();
    gi++;
    if (gi < playlist.length) return beginGame();
    return showFinal();
  }
  gameSet = game.set || null;
  Sfx.ambience(gameDef.amb || AMBIENT[world.name] || '');
  const c = game.cam || gameDef.cam;
  camTo(c.pos, c.look, [c.pos[0] + 7, c.pos[1] * 1.25, c.pos[2] * 1.5]);
  cam.rate = 0.9;
  setPhase('intro');
  sfx('card');
}
function finishGame() {
  const mult = gi === playlist.length - 1 && playlist.length > 1 ? 2 : 1;
  results = game.ranking.map((id, i) => { const place = game.placeOf ? game.placeOf[id] || i + 1 : i + 1; return { p: players.get(id), place, pts: (POINTS[place - 1] || 10) * mult }; }).filter((r) => r.p);
  for (const r of results) r.p.score += r.pts;
  const w = results[0] && results[0].p;
  for (const p of players.values()) { p.vel.set(0, 0, 0); if (p.mood === 'flail') p.mood = ''; }
  for (const r of results) if (r.place === 1) { r.p.mood = 'cheer'; r.p.yawT = 0; }
  if (w && w.alive && !game.keepCam) { camTo([w.pos.x - 2.2, w.pos.y + 5.2, w.pos.z + 9.5], [w.pos.x + 2.2, w.pos.y + 0.9, w.pos.z]); cam.rate = 1.6; }
  if (w) fx.burst(new THREE.Vector3(w.pos.x, w.pos.y + 2.4, w.pos.z), PALETTE, 40, { flat: true, size: 0.24, speed: 4, up: 6, gravity: 7, life: 2.4 });
  sfx('whistle'); sfx('win'); sfx('applause');
  gameSet = game.set || null;
  if (gameSet && gameSet.cheer) gameSet.cheer(1);
  setPhase('result');
}
function showFinal() {
  clearStage();
  lobby.visible = true;
  world.mood('sunset');
  Sfx.ambience('crowd');
  podium.visible = true;
  const sorted = [...players.values()].sort((a, b) => b.score - a.score);
  const spots = [[0, 1.3], [-1.6, 0.9], [1.6, 0.6]];
  sorted.forEach((p, i) => {
    p.playing = true; p.ch.root.visible = true; p.vel.set(0, 0, 0); p.vy = 0; p.ground = true; p.yawT = 0;
    if (i < 3) { p.pos.set(spots[i][0], spots[i][1], 0); p.mood = i === 0 ? 'cheer' : ''; p.fy = spots[i][1]; }
    else { // everyone else gathers on both sides and looks at the podium
      const k = i - 3, side = k % 2 ? 1 : -1, j = Math.floor(k / 2);
      p.pos.set(side * (3.5 + (j % 3) * 1.25), 0, 0.3 + Math.floor(j / 3) * 1.4 + (j % 3) * 0.35);
      p.mood = ''; p.yawT = Math.atan2(-p.pos.x * 0.6, 3);
    }
  });
  results = sorted.map((p, i) => ({ p, place: i + 1, pts: p.score }));
  camTo(CAM_FINAL.pos, CAM_FINAL.look, [0, 9, 22]);
  cam.rate = 1.4;
  sfx('drumroll'); setTimeout(() => { sfx('fanfare'); sfx('applause'); sfx('cheer'); }, 900);
  setPhase('final');
}
function backToLobby() {
  if (phase !== 'final' || busy) return;
  wipe(() => {
    podium.visible = false;
    world.mood('day');
    Sfx.ambience('sea');
    for (const p of players.values()) { p.mood = ''; p.pos.y = 0; p.fy = 0; }
    for (const p of [...players.values()]) if (!p.bot && !p.on) removePlayer(p.id);
    camTo(CAM_LOBBY.pos, CAM_LOBBY.look, true);
    setPhase('lobby');
  });
}

let bigText = '';
function big(text) {
  if (text === bigText) return;
  bigText = text;
  const el = $('big');
  el.classList.toggle('hide', !text);
  if (text) { el.textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}
// One step of the game in play. A game that breaks is ended instead of freezing the TV.
function step(dt, playing) {
  try { game.update(dt, playing); }
  catch (e) {
    console.error('Game error in ' + gameDef.id, e);
    if (!game.done) { game.ranking = [...players.values()].filter((p) => p.playing).sort((a, b) => b.score - a.score).map((p) => p.id); game.placeOf = null; game.done = true; }
    if (phase !== 'play') { game.update = () => {}; }
  }
}

function update(dt) {
  pt += dt; T += dt;
  world.update(T, dt);
  fx.update(dt);
  const list = [...players.values()];
  if (phase === 'title') {
    for (const p of list) if (p.demo) roam(p, dt);
    separate(list.filter((p) => p.demo), 0.42);
    lobbySet.run(T);
    const a = T * 0.1 + 0.5;
    camTo([Math.sin(a) * 23, 8.2 + Math.sin(T * 0.21) * 1.2, Math.cos(a) * 23], [0, 1.6, 0]);
    cam.rate = 3;
  } else if (phase === 'lobby') {
    for (const p of list) roam(p, dt);
    separate(list, 0.42);
    lobbySet.run(T);
  } else if (phase === 'intro') {
    step(dt, false);
    if (pt > 6.5) setPhase('count');
  } else if (phase === 'count') {
    step(dt, false);
    const n = 3 - Math.floor(pt);
    if (n >= 1 && String(n) !== bigText) { big(String(n)); sfx('tick'); }
    if (pt >= 3) { big('GO!'); sfx('go'); setPhase('play'); }
  } else if (phase === 'play') {
    step(dt, true);
    if (pt > 0.9 && bigText === 'GO!') big('');
    if ((hudT -= dt) <= 0) { hudT = 0.2; liveHud(); }
    if (game.done) finishGame();
  } else if (phase === 'result') {
    step(dt, false);
    if (pt > 6.5 && !busy) { gi++; wipe(gi < playlist.length ? beginGame : showFinal); }
  } else if (phase === 'final') {
    lobbySet.run(T);
    confettiT -= dt; fireT -= dt;
    if (confettiT <= 0) {
      confettiT = 0.3;
      fx.burst(new THREE.Vector3((Math.random() - 0.5) * 9, 7.5, (Math.random() - 0.5) * 3), PALETTE, 9, { flat: true, size: 0.26, speed: 1.6, up: 0.6, gravity: 2.6, life: 3.2 });
    }
    if (fireT <= 0) { // fireworks over the island
      fireT = 0.7 + Math.random() * 1.1;
      const c = PALETTE[Math.floor(Math.random() * 12)];
      fx.burst(new THREE.Vector3((Math.random() - 0.5) * 26, 9 + Math.random() * 6, -9 - Math.random() * 8), [c, '#FFFFFF', c], 34, { glow: true, size: 0.22, speed: 5.5, up: 2.5, gravity: 3.5, life: 1.5 });
      sfx('firework');
    }
  }
  for (const p of list) {
    if (!p.ch.root.visible) continue;
    const moving = phase === 'lobby' || phase === 'play' || phase === 'title';
    p.ch.update(dt, moving ? Math.hypot(p.vel.x, p.vel.z) / 5 : 0, p.yawT, !p.ground && moving, p.mood);
    // the soft shadow stays on the floor while its owner jumps
    const fy = p.fy, h = fy == null ? 9 : p.pos.y - fy;
    p.blob.visible = h > -0.3 && h < 8;
    if (p.blob.visible) { p.blob.position.y = -h + 0.04; const s = Math.max(0.45, 1 - h * 0.09); p.blob.scale.set(s, 1, s); p.blob.material.opacity = Math.max(0.25, 1 - h * 0.12); }
  }
  // camera
  if (game && game.camNow && (phase === 'play' || phase === 'count')) { camTo(game.camNow.pos, game.camNow.look); cam.rate = Math.max(cam.rate, 5); }
  const k = Math.min(1, cam.rate * dt);
  cam.pos.lerp(cam.tp, k); cam.look.lerp(cam.tl, k);
  camera.position.copy(cam.pos);
  camera.position.x += Math.sin(T * 0.23) * 0.35;
  if (cam.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake; cam.shake *= Math.max(0, 1 - dt * 7); }
  camera.lookAt(cam.look);
}

// ---------- what the TV shows on top of the 3D ----------
const dot = (p) => `<i style="background:${PALETTE[p.idx]}"></i>`;
function show(id, on) { $(id).classList.toggle('hide', !on); }
let toastT = 0;
function toast(text) { $('hint').textContent = text; show('hint', true); clearTimeout(toastT); toastT = setTimeout(hud, 3500); }
// little pictures of the phone controls for the card that introduces each game
const ICON = {
  pad: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#2B2140" stroke-width="4" opacity=".35"/><circle class="wig" cx="32" cy="32" r="12" fill="#3FA9F5"/></svg>',
  btn: '<svg viewBox="0 0 64 64"><circle cx="32" cy="35" r="24" fill="#B8323A"/><circle class="press" cx="32" cy="29" r="24" fill="#FF5A5F"/></svg>',
  sling: '<svg viewBox="0 0 64 64"><path d="M14 8 L32 30 L50 8" fill="none" stroke="#A97848" stroke-width="7" stroke-linecap="round"/><path d="M32 30 V60" stroke="#A97848" stroke-width="7" stroke-linecap="round"/><g class="pull"><path d="M14 10 L32 40 L50 10" fill="none" stroke="#2B2140" stroke-width="2.5"/><circle cx="32" cy="40" r="7" fill="#FF5A5F"/></g></svg>',
  hold: '<svg viewBox="0 0 64 64"><rect x="6" y="40" width="52" height="16" rx="8" fill="#B8323A"/><rect class="press" x="6" y="32" width="52" height="16" rx="8" fill="#FF5A5F"/><path d="M32 26 V8 M24 15 L32 7 L40 15" fill="none" stroke="#2B2140" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flick: '<svg viewBox="0 0 64 64"><g class="flick"><circle cx="32" cy="46" r="11" fill="#3FA9F5"/><path d="M32 30 V10 M23 18 L32 9 L41 18" fill="none" stroke="#2B2140" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>',
};
function controls(d) {
  if (d.mode === 'sling') return `<span>${ICON.sling}<b>Slingshot</b><em>Pull back, aim, let go</em></span>`;
  if (d.mode === 'hold') return `<span>${ICON.hold}<b>Whole screen</b><em>${esc(d.btn)}</em></span>`;
  if (d.mode === 'flick') return `<span>${ICON.flick}<b>Swipe</b><em>Flick it up the ice</em></span>`;
  return (d.pad === false ? '' : `<span>${ICON.pad}<b>Thumb pad</b><em>${d.id === 'copycat' ? 'Flick' : 'Move'}</em></span>`) + (d.btn ? `<span>${ICON.btn}<b>Big button</b><em>${esc(d.btn)}</em></span>` : '');
}
function liveHud() {
  if (!game) return;
  const list = [...players.values()].filter((p) => p.playing), left = list.filter((p) => p.alive).length;
  $('top-info').textContent = phase === 'result' ? 'Finished' : game.info || `${left} left`;
  const c = phase === 'play' ? game.call : null, el = $('call');
  show('call', !!c);
  if (c) {
    const html = c.arrow ? `<svg viewBox="0 0 100 100" style="transform:rotate(${{ U: 0, R: 90, D: 180, L: 270 }[c.arrow]}deg)"><path d="M50 8 L88 52 H64 V92 H36 V52 H12 Z" fill="#fff"/></svg>` : esc(c.text);
    if (el.dataset.h !== html + c.color) { el.dataset.h = html + c.color; el.innerHTML = html; el.style.background = c.color; el.classList.toggle('arrow', !!c.arrow); }
  }
  const live = game.live && phase === 'play';
  const html = list.sort((a, b) => (live ? game.live[b.id] - game.live[a.id] : b.score - a.score) || a.idx - b.idx)
    .map((p) => `<div class="chip${p.alive ? '' : ' out'}">${dot(p)}<span>${esc(p.name)}</span><b>${live ? Math.floor(game.live[p.id] || 0) : p.score}</b></div>`).join('');
  if ($('chips').dataset.h !== html) { $('chips').dataset.h = html; $('chips').innerHTML = html; }
}
function hud() {
  const inLobby = phase === 'lobby', inGame = ['intro', 'count', 'play', 'result'].includes(phase), list = real();
  show('titlebox', phase === 'title');
  show('join', inLobby);
  show('tvbtns', inLobby || phase === 'final');
  show('b-bot', inLobby); show('b-unbot', inLobby && list.some((p) => p.bot));
  $('b-start').textContent = inLobby ? 'START' : 'BACK TO LOBBY';
  show('hint', inLobby);
  if (inLobby) {
    const cap = players.get(captain);
    $('count').textContent = `${list.length} of 12 players`;
    $('hint').textContent = cap ? `${cap.name} is the captain. Captain, press START on your phone when everyone is in.` : 'Drag on your phone to walk around here. The first one in is the captain.';
  }
  show('roomtag', inGame);
  show('top', phase === 'play' || phase === 'count' || phase === 'result');
  show('chips', inGame);
  show('card', phase === 'intro');
  show('result', phase === 'result' || phase === 'final');
  show('winner', phase === 'final');
  if (phase !== 'count' && phase !== 'play') big('');
  if (inGame) { $('roomtag').textContent = `Room ${code}`; $('top-name').textContent = gameDef.name; liveHud(); } else show('call', false);
  $('b-len').textContent = `Games: ${matchLen === GAMES.length ? 'all ' + matchLen : matchLen}`;
  show('b-len', inLobby); show('b-pick', inLobby);
  if (phase === 'intro') {
    const last = gi === playlist.length - 1 && playlist.length > 1;
    $('card').innerHTML = `<div class="num">GAME ${gi + 1} OF ${playlist.length}${last ? ' · DOUBLE POINTS' : ''}</div><div class="title">${esc(gameDef.name)}</div><p>${esc(gameDef.how)}</p><div class="ctl">${controls(gameDef)}</div>`;
  }
  if (phase === 'result' || phase === 'final') {
    const n = results.length;
    $('result').innerHTML = `<h2>${phase === 'final' ? 'Final scores' : esc(gameDef.name)}</h2>` + results.map((r, i) =>
      `<div class="row${r.place === 1 ? ' first' : ''}" style="animation-delay:${(0.25 + (n - 1 - i) * 0.09).toFixed(2)}s"><span class="pl">${r.place}</span>${dot(r.p)}<span class="nm">${esc(r.p.name)}</span><span class="pts">${phase === 'final' ? r.pts : '+' + r.pts}</span></div>`).join('');
    for (let i = 0; i < n; i++) setTimeout(() => { if (phase === 'result' || phase === 'final') sfx('tally', { rate: 1 + i * 0.05 }); }, 250 + i * 90);
  }
  if (phase === 'final' && results[0]) $('winner').innerHTML = `<div class="small">THE WINNER IS</div><div class="title" style="color:${PALETTE[results[0].p.idx]}">${esc(results[0].p.name)}!</div>`;
}
// What the phones need to know.
function publish() {
  if (!net) return;
  const pl = {};
  for (const p of players.values()) if (!p.bot) pl[p.id] = { i: p.idx, s: p.score, o: p.playing && !p.alive ? 1 : 0, w: p.playing ? 0 : 1, t: (game && game.notes && game.notes[p.id]) || '' };
  const ph = phase === 'title' ? 'lobby' : phase;
  net.send({ t: 'state', s: {
    ph, len: matchLen, total: GAMES.length, n: real().length, bots: real().filter((p) => p.bot).length, pl,
    g: gameDef && ph !== 'lobby' && ph !== 'final' ? { n: gameDef.name, how: gameDef.how, btn: gameDef.btn, pad: gameDef.pad === false ? 0 : 1, flick: gameDef.id === 'copycat' ? 1 : 0, m: gameDef.mode || '', i: gi + 1, of: playlist.length } : null,
    win: phase === 'final' && results[0] ? results[0].p.name : (phase === 'result' && results[0] ? results[0].p.name : ''),
    rank: phase === 'result' || phase === 'final' ? Object.fromEntries(results.map((r) => [r.p.id, [r.place, r.pts]])) : null,
  } });
}

// ---------- connection ----------
let net = null;
function onMsg(msg) {
  if (msg.t === 'host:ok') {
    code = msg.code;
    Net.store('rumpus-host', { code, token: msg.token });
    $('code').textContent = code;
    $('url').textContent = joinBase.replace(/^https?:\/\//, '') + '/play';
    $('qr').src = Net.BASE + '/api/qr?u=' + encodeURIComponent(joinBase + '/play?c=' + code);
    hud(); publish();
    const demo = Number(qs.get('demo'));
    if (demo && !botSeq) { for (let i = 0; i < Math.min(12, demo); i++) addBot(); if (qs.get('go') !== '0') setTimeout(startMatch, 1500); }
  } else if (msg.t === 'roster') onRoster(msg);
  else if (msg.t === 'in') {
    const p = players.get(msg.p);
    if (p) { p.input.x = Math.max(-1, Math.min(1, +msg.x || 0)); p.input.y = Math.max(-1, Math.min(1, +msg.y || 0)); p.input.a = msg.a ? 1 : 0; }
  } else if (msg.t === 'cmd' && msg.cap) {
    if (phase === 'title') leaveTitle();
    else if (msg.a === 'start') startMatch();
    else if (msg.a === 'addbot') addBot();
    else if (msg.a === 'delbot') removeBot();
    else if (msg.a === 'lobby') backToLobby();
    else if (msg.a === 'len') cycleLen();
  }
}

const LOGO = [...'RUMPUS!'].map((ch, i) => `<span style="background:${PALETTE[[0, 1, 2, 4, 6, 8, 9][i]]};animation-delay:${(0.25 + i * 0.11).toFixed(2)}s">${ch}</span>`).join('');
$('logo').innerHTML = LOGO; $('biglogo').innerHTML = LOGO;
$('b-start').onclick = () => (phase === 'lobby' ? startMatch() : backToLobby());
$('b-len').onclick = cycleLen;
$('b-pick').onclick = () => {
  $('picker').innerHTML = '<h2>Play one game</h2><div class="grid">' + GAMES.map((d, i) => `<button data-i="${i}">${esc(d.name)}</button>`).join('') + '</div><button id="b-close">Close</button>';
  show('picker', true); sfx('pop');
};
$('picker').onclick = (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) startMatch(GAMES[+i]); else if (e.target.id === 'b-close') show('picker', false); };
$('b-bot').onclick = addBot;
$('b-unbot').onclick = removeBot;
$('b-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
window.addEventListener('pointerdown', (e) => { Sfx.unlock(); if (phase === 'title') { e.preventDefault(); leaveTitle(); } });
window.addEventListener('keydown', (e) => {
  Sfx.unlock();
  if (phase === 'title') return void leaveTitle();
  if (e.key === 'Enter') (phase === 'lobby' ? startMatch() : backToLobby());
  else if (e.key === 'Escape') show('picker', false);
  else if (e.key === 'b' || e.key === 'B') addBot();
  else if (e.key === 'f' || e.key === 'F') $('b-full').onclick();
});

(async function boot() {
  try { await Promise.all([document.fonts.load('800 54px Nunito'), document.fonts.load('40px "Lilita One"')]); } catch {}
  try {
    const info = await fetch(Net.BASE + '/api/info').then((r) => r.json());
    if (info.local && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && info.lan[0]) joinBase = info.lan[0];
  } catch {}
  if (qs.get('demo') || qs.get('title') === '0') { phase = 'lobby'; camTo(CAM_LOBBY.pos, CAM_LOBBY.look, true); }
  else { // the title screen: the cast runs about on the island until someone presses a button
    document.body.classList.add('title');
    for (let i = 0; i < 12; i++) { const p = addPlayer('demo' + i, '', true, true, i); const a = Math.random() * 6.28, d = 2 + Math.random() * 5; p.pos.set(Math.sin(a) * d, 0, Math.cos(a) * d); }
  }
  const saved = Net.store('rumpus-host') || {};
  net = Net.connect((api) => api.send({ t: 'host', code: saved.code, token: saved.token }), onMsg, (on) => show('conn', !on));
  hud();
  // The game always advances in 1/60 s steps, so it plays the same on a slow TV as on a fast one.
  let last = performance.now(), acc = 0, slow = 0, level = 0, avg = 16;
  const adapt = !qs.get('gfx');
  function frame(now) {
    const raw = now - last;
    acc += Math.min(0.25, raw / 1000) * SPEED;
    last = now;
    let n = 0;
    while (acc >= 1 / 60 && n++ < 40) { try { update(1 / 60); } catch (e) { console.error(e); } acc -= 1 / 60; }
    try { world.render(); } catch (e) { console.error(e); }
    // if the TV cannot keep up, trade a little polish for smooth play
    if (adapt && raw < 400 && !document.hidden) { avg += (raw - avg) * 0.05; slow = avg > 30 ? slow + raw : 0; if (slow > 3000 && level < 3) { world.cheaper(++level); slow = 0; avg = 16; } }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.RUMPUS = { get phase() { return phase; }, get game() { return gameDef && gameDef.id; }, get gi() { return gi; }, get busy() { return busy; }, stageCount: () => (stage ? stage.children.length : 0), get call() { return (game && game.call && game.call.text) || ''; }, get live() { return game && game.live; }, players, addBot, startMatch, GAMES, world };
})();
