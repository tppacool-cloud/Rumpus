// RUMPUS! on the TV: runs the whole 3D game. Phones only send a thumb pad and a button.
import { THREE, RoundedBoxGeometry, makeRenderer, makeWorld, Fx, PALETTE, nameTag, tree, pine, lamp, bunting, crate, m, mat } from './world.js';
import { makeChar } from './chars.js';
import TileDrop from './game-tiledrop.js';
import SetA from './games-a.js';
import SetB from './games-b.js';
import SetC from './games-c.js';

const GAMES = [TileDrop, ...SetA, ...SetB, ...SetC];
const LENGTHS = [4, 6, 8, 12, GAMES.length];
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1; // only for testing
const POINTS = [100, 80, 65, 55, 45, 40, 35, 30, 25, 20, 15, 10];
const BOT_NAMES = ['Biscuit', 'Pickle', 'Noodle', 'Mango', 'Pepper', 'Waffle', 'Peanut', 'Olive', 'Toffee', 'Sprout', 'Pumpkin', 'Cocoa'];
const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const sfx = (n) => window.Sfx && window.Sfx.play(n);
const esc = Net.esc;

const renderer = makeRenderer($('gl'), qs.get('gfx'));
const scene = new THREE.Scene();
const world = makeWorld(scene);
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 400);
const fx = new Fx(scene);
const actors = new THREE.Group();
scene.add(actors);

// ---------- camera ----------
const cam = { pos: new THREE.Vector3(0, 12, 24), look: new THREE.Vector3(), tp: new THREE.Vector3(0, 12, 24), tl: new THREE.Vector3(), rate: 2.2 };
function camTo(pos, look, snapFrom) {
  cam.tp.fromArray(pos); cam.tl.fromArray(look);
  if (snapFrom === true) { cam.pos.copy(cam.tp); cam.look.copy(cam.tl); }
  else if (snapFrom) { cam.pos.fromArray(snapFrom); cam.look.copy(cam.tl); }
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the same width in view on windows that are not 16:9
  const base = Math.tan((34 * Math.PI) / 360);
  camera.fov = (Math.atan(base * Math.max(1, (16 / 9) / camera.aspect)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- the lobby island ----------
const lobby = new THREE.Group();
const podium = new THREE.Group();
scene.add(lobby);
const ISLAND = 8.3; // how far a character can walk from the middle
function disc(color, r, h, y, r2, rough) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r2 == null ? r : r2, h, 72), mat(color, rough == null ? 0.8 : rough));
  o.position.y = y; o.receiveShadow = true; o.castShadow = true;
  return o;
}
(function buildLobby() {
  lobby.add(disc('#8FD468', 9.4, 0.5, -0.25, 9.6));
  lobby.add(disc('#F0D08F', 9.6, 1.5, -1.25, 9.0));
  lobby.add(disc('#D9AE6E', 9.0, 1.6, -2.8, 7.4));
  const foam = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.6, 72), new THREE.MeshBasicMaterial({ color: '#F2FFFD', transparent: true, opacity: 0.75 }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = world.SEA_Y + 0.03; lobby.add(foam); lobby.userData.foam = foam;
  lobby.add(disc('#FF8A5B', 4.0, 0.06, 0.03));
  lobby.add(disc('#FFF4DE', 3.7, 0.08, 0.04));
  lobby.add(disc('#FFC83D', 1.5, 0.1, 0.05));
  lobby.add(disc('#FFF4DE', 1.2, 0.12, 0.06));
  for (let i = 0; i < 12; i++) { // one painted spot per player colour
    const a = (i / 12) * Math.PI * 2;
    const d = disc(PALETTE[i], 0.5, 0.06, 0.03); d.castShadow = false;
    d.position.x = Math.sin(a) * 5.6; d.position.z = Math.cos(a) * 5.6;
    lobby.add(d);
  }
  // trees round the back, lamps, bunting, a pile of crates
  [[-7.6, -3.2, 1.5, 0], [-5.6, -6.4, 1.25, 1], [-2.6, -8.2, 1.6, 0], [0.6, -8.7, 1.2, 1], [3.6, -7.9, 1.55, 0], [6.3, -5.8, 1.3, 1], [8.0, -2.6, 1.45, 0], [-8.5, 0.6, 1.1, 1], [8.6, 1.0, 1.15, 1]]
    .forEach(([x, z, s, k]) => { const t = (k ? pine : tree)(s); t.position.set(x, 0, z); t.rotation.y = x; lobby.add(t); });
  const posts = [[-6.6, 2.4], [-4.4, -4.9], [4.4, -4.9], [6.6, 2.4]].map(([x, z], i) => { const l = lamp(['#FFD36B', '#FF9DB0', '#9BE7FF', '#FFD36B'][i]); l.position.set(x, 0, z); lobby.add(l); return l.position; });
  for (let i = 0; i < 3; i++) lobby.add(bunting(posts[i].clone().setY(2.75), posts[i + 1].clone().setY(2.75), i === 1 ? 15 : 10, i === 1 ? 0.9 : 0.6));
  [[6.2, 0, -1.2, 0.95, '#E2A458'], [7.1, 0, -0.4, 0.8, '#F07C6C'], [6.5, 0.9, -1.0, 0.7, '#5BB8E8']].forEach(([x, y, z, s, c]) => { const b = crate(s, c); b.position.set(x, y + s / 2, z); b.rotation.y = x; lobby.add(b); });
  for (let i = 0; i < 16; i++) { // flowers
    const a = i * 2.4, d = 4.6 + (i * 37 % 40) / 10;
    lobby.add(m('sphere', ['#FFFFFF', '#FFD84A', '#FF9DB0'][i % 3], [0.1, 0.07, 0.1], [Math.sin(a) * d, 0.06, Math.cos(a) * d]));
  }
  // winners' podium (only shown at the end)
  [[0, 1.3, '#FFC83D'], [-1.6, 0.9, '#D5DCE8'], [1.6, 0.6, '#E59A5E']].forEach(([x, h, c]) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.5, h, 1.5, 3, 0.12), mat(c, 0.5));
    b.position.set(x, h / 2, 0); b.castShadow = b.receiveShadow = true; podium.add(b);
  });
  podium.visible = false;
  lobby.add(podium);
})();
const CAM_LOBBY = { pos: [-3.1, 8.8, 17.6], look: [-3.1, 0.5, -0.2] };
const CAM_FINAL = { pos: [1.6, 5.6, 16], look: [1.6, 1.9, 0] };
camTo(CAM_LOBBY.pos, CAM_LOBBY.look, true);

// ---------- players ----------
const players = new Map();
let captain = null, botSeq = 0, code = '', joinBase = location.origin;
let phase = 'lobby', pt = 0, T = 0, game = null, gameDef = null, stage = null, gi = 0, playlist = [], results = null, confettiT = 0, matchLen = 6, hudT = 0;

function freeLook() {
  const used = new Set([...players.values()].map((p) => p.idx));
  let i = 0;
  while (used.has(i)) i++;
  return i % 12;
}
function addPlayer(id, name, bot) {
  const idx = freeLook();
  const ch = makeChar(idx);
  const tag = nameTag(name, PALETTE[idx]);
  tag.position.y = 2.05;
  ch.root.add(tag);
  const p = { id, name, idx, bot, on: true, ch, tag, pos: ch.root.position, vel: new THREE.Vector3(), vy: 0, ground: true, input: { x: 0, y: 0, a: 0 }, prevA: 0, score: 0, alive: true, yawT: 0, mood: '', playing: false, wander: { t: 0, x: 0, z: 0 } };
  const a = (idx / 12) * Math.PI * 2;
  p.pos.set(Math.sin(a) * 5.6, 0, Math.cos(a) * 5.6);
  p.yawT = a + Math.PI;
  actors.add(ch.root);
  players.set(id, p);
  if (phase === 'lobby') { fx.burst(p.pos.clone().setY(0.6), [PALETTE[idx], '#FFFFFF'], 12, { speed: 2.5, up: 4 }); sfx('join'); }
  else ch.root.visible = false; // joined mid-game: plays from the next one
  return p;
}
function removePlayer(id) {
  const p = players.get(id);
  if (!p) return;
  actors.remove(p.ch.root);
  p.tag.material.map.dispose(); p.tag.material.dispose();
  players.delete(id);
}
function addBot() {
  if (players.size >= 12 || phase !== 'lobby') return;
  const used = new Set([...players.values()].map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot';
  addPlayer('bot' + ++botSeq, name, true);
  hud(); publish();
}
function removeBot() {
  if (phase !== 'lobby') return;
  const b = [...players.values()].reverse().find((p) => p.bot);
  if (b) { removePlayer(b.id); hud(); publish(); }
}
function onRoster(msg) {
  captain = msg.cap;
  const ids = new Set(msg.players.map((p) => p.id));
  for (const rp of msg.players) {
    let p = players.get(rp.id);
    if (!p) {
      if (players.size >= 12) { const b = [...players.values()].find((x) => x.bot); if (b) removePlayer(b.id); }
      p = addPlayer(rp.id, rp.name, false);
    }
    p.on = rp.on;
    if (!rp.on) { p.input.x = p.input.y = p.input.a = 0; }
  }
  for (const p of [...players.values()]) if (!p.bot && !ids.has(p.id) && (phase === 'lobby' || !p.playing)) removePlayer(p.id);
  hud(); publish();
}

// Walking about on the island (lobby and the end screen).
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
  if (p.input.a && !p.prevA && p.ground) { p.vy = 7.4; p.ground = false; sfx('jump'); }
  p.prevA = p.input.a;
  p.vy -= 22 * dt;
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.pos.y += p.vy * dt;
  const d = Math.hypot(p.pos.x, p.pos.z);
  if (d > ISLAND) { p.pos.x *= ISLAND / d; p.pos.z *= ISLAND / d; }
  if (p.pos.y <= 0) { p.pos.y = 0; p.vy = 0; p.ground = true; }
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

// ---------- match flow ----------
function setPhase(p) { phase = p; pt = 0; hud(); publish(); }

function startMatch(only) {
  if (phase !== 'lobby') return;
  if (players.size < 1) return toast('Someone needs to join first. Scan the code with a phone, or add a bot.');
  show('picker', false);
  const ok = GAMES.filter((d) => players.size >= (d.min || 1));
  if (only) playlist = [only];
  else if (qs.get('only')) playlist = GAMES.filter((d) => qs.get('only').split(',').includes(d.id));
  else if (qs.get('all')) playlist = GAMES.slice(Number(qs.get('from')) || 0);
  else {
    // a fresh random mix every match; the picks you just played come back last
    const mix = ok.map((d) => [Math.random() + (lastPlayed.includes(d.id) ? 1 : 0), d]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    playlist = mix.slice(0, Math.min(matchLen, mix.length));
    lastPlayed = playlist.map((d) => d.id);
  }
  if (!playlist.length) return toast('That game needs at least two players.');
  gi = 0;
  for (const p of players.values()) p.score = 0;
  sfx('start');
  beginGame();
}
let lastPlayed = [];
function cycleLen() { if (phase !== 'lobby') return; matchLen = LENGTHS[(LENGTHS.indexOf(matchLen) + 1) % LENGTHS.length]; hud(); publish(); }
function beginGame() {
  gameDef = playlist[gi];
  lobby.visible = false;
  fx.clear();
  stage = new THREE.Group();
  scene.add(stage);
  const list = [...players.values()];
  for (const p of list) { p.playing = true; p.alive = true; p.mood = ''; p.ch.root.visible = true; p.input.a = 0; p.stun = 0; p.dashing = 0; if (p.bot) p.input.x = p.input.y = 0; }
  game = gameDef.create({
    stage, players: list, fx, sfx, world, refresh() { hud(); publish(); },
    onOut(p) {
      p.ch.root.visible = false;
      net.send({ t: 'to', p: p.id, m: { out: 1 } });
      hud(); publish();
    },
  });
  const c = game.cam || gameDef.cam;
  camTo(c.pos, c.look, [c.pos[0] + 7, c.pos[1] * 1.25, c.pos[2] * 1.5]);
  cam.rate = 0.9;
  setPhase('intro');
}
function finishGame() {
  const mult = gi === playlist.length - 1 && playlist.length > 1 ? 2 : 1;
  results = game.ranking.map((id, i) => { const place = game.placeOf ? game.placeOf[id] || i + 1 : i + 1; return { p: players.get(id), place, pts: (POINTS[place - 1] || 10) * mult }; }).filter((r) => r.p);
  for (const r of results) r.p.score += r.pts;
  const w = results[0] && results[0].p;
  for (const p of players.values()) { p.vel.set(0, 0, 0); if (p.mood === 'flail') p.mood = ''; }
  if (w) { w.mood = 'cheer'; w.yawT = 0; }
  if (w && w.alive) { camTo([w.pos.x - 2.2, 5.2, w.pos.z + 9.5], [w.pos.x + 2.2, 0.9, w.pos.z]); cam.rate = 1.6; }
  sfx('win');
  setPhase('result');
}
function endGame() {
  if (stage) { scene.remove(stage); game.dispose(); stage = null; game = null; }
  for (const p of players.values()) { p.pos.y = 0; p.vy = 0; p.ground = true; p.stun = 0; p.dashing = 0; p.mood = ''; }
  fx.clear();
  lobby.visible = true;
}
function showFinal() {
  endGame();
  podium.visible = true;
  const sorted = [...players.values()].sort((a, b) => b.score - a.score);
  const spots = [[0, 1.3], [-1.6, 0.9], [1.6, 0.6]];
  sorted.forEach((p, i) => {
    p.playing = true; p.ch.root.visible = true; p.vel.set(0, 0, 0); p.vy = 0; p.ground = true; p.yawT = 0;
    if (i < 3) { p.pos.set(spots[i][0], spots[i][1], 0); p.mood = i === 0 ? 'cheer' : ''; }
    else { // everyone else gathers on both sides and looks at the podium
      const k = i - 3, side = k % 2 ? 1 : -1, j = Math.floor(k / 2);
      p.pos.set(side * (3.5 + (j % 3) * 1.25), 0, 0.3 + Math.floor(j / 3) * 1.4 + (j % 3) * 0.35);
      p.mood = ''; p.yawT = Math.atan2(-p.pos.x * 0.6, 3);
    }
  });
  results = sorted.map((p, i) => ({ p, place: i + 1, pts: p.score }));
  camTo(CAM_FINAL.pos, CAM_FINAL.look, [0, 9, 22]);
  cam.rate = 1.4;
  sfx('fanfare');
  setPhase('final');
}
function backToLobby() {
  if (phase !== 'final') return;
  podium.visible = false;
  for (const p of players.values()) { p.mood = ''; p.pos.y = 0; }
  for (const p of [...players.values()]) if (!p.bot && !p.on) removePlayer(p.id);
  camTo(CAM_LOBBY.pos, CAM_LOBBY.look);
  cam.rate = 1.6;
  setPhase('lobby');
}

let bigText = '';
function big(text) {
  if (text === bigText) return;
  bigText = text;
  const el = $('big');
  el.classList.toggle('hide', !text);
  if (text) { el.textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

function update(dt) {
  pt += dt; T += dt;
  world.update(T, dt);
  fx.update(dt);
  const list = [...players.values()];
  if (phase === 'lobby') {
    for (const p of list) roam(p, dt);
    separate(list, 0.42);
    lobby.userData.foam.scale.setScalar(1 + Math.sin(T * 1.4) * 0.012);
  } else if (phase === 'intro') {
    game.update(dt, false);
    if (pt > 6.5) setPhase('count');
  } else if (phase === 'count') {
    game.update(dt, false);
    const n = 3 - Math.floor(pt);
    if (n >= 1 && String(n) !== bigText) { big(String(n)); sfx('tick'); }
    if (pt >= 3) { big('GO!'); sfx('go'); setPhase('play'); }
  } else if (phase === 'play') {
    game.update(dt, true);
    if (pt > 0.9 && bigText === 'GO!') big('');
    if ((hudT -= dt) <= 0) { hudT = 0.2; liveHud(); }
    if (game.done) finishGame();
  } else if (phase === 'result') {
    game.update(dt, false);
    if (pt > 6.5) { gi++; if (gi < playlist.length) { endGame(); beginGame(); } else showFinal(); }
  } else if (phase === 'final') {
    confettiT -= dt;
    if (confettiT <= 0) {
      confettiT = 0.35;
      fx.burst(new THREE.Vector3((Math.random() - 0.5) * 9, 7.5, (Math.random() - 0.5) * 3), PALETTE, 9, { flat: true, size: 0.26, speed: 1.6, up: 0.6, gravity: 2.6, life: 3.2 });
    }
  }
  for (const p of list) {
    if (!p.ch.root.visible) continue;
    const moving = phase === 'lobby' || phase === 'play';
    p.ch.update(dt, moving ? Math.hypot(p.vel.x, p.vel.z) / 5 : 0, p.yawT, !p.ground && moving, p.mood);
  }
  // camera
  const k = Math.min(1, cam.rate * dt);
  cam.pos.lerp(cam.tp, k); cam.look.lerp(cam.tl, k);
  camera.position.copy(cam.pos);
  camera.position.x += Math.sin(T * 0.23) * 0.35;
  camera.lookAt(cam.look);
}

// ---------- what the TV shows on top of the 3D ----------
const dot = (p) => `<i style="background:${PALETTE[p.idx]}"></i>`;
function show(id, on) { $(id).classList.toggle('hide', !on); }
let toastT = 0;
function toast(text) { $('hint').textContent = text; show('hint', true); clearTimeout(toastT); toastT = setTimeout(hud, 3500); }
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
  const inLobby = phase === 'lobby', inGame = ['intro', 'count', 'play', 'result'].includes(phase), list = [...players.values()];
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
    $('card').innerHTML = `<div class="num">GAME ${gi + 1} OF ${playlist.length}${last ? ' · DOUBLE POINTS' : ''}</div><div class="title">${esc(gameDef.name)}</div><p>${esc(gameDef.how)}</p>
      <div class="ctl">${gameDef.pad === false ? '' : `<span>Thumb pad <em>${gameDef.id === 'copycat' ? 'Flick' : 'Move'}</em></span>`}${gameDef.btn ? `<span>Big button <em>${esc(gameDef.btn)}</em></span>` : ''}</div>`;
  }
  if (phase === 'result' || phase === 'final') {
    $('result').innerHTML = `<h2>${phase === 'final' ? 'Final scores' : esc(gameDef.name) + ' results'}</h2>` + results.map((r) =>
      `<div class="row"><span class="pl">${r.place}</span>${dot(r.p)}<span class="nm">${esc(r.p.name)}</span><span class="pts">${phase === 'final' ? r.pts : '+' + r.pts}</span></div>`).join('');
  }
  if (phase === 'final' && results[0]) $('winner').innerHTML = `<div class="small">THE WINNER IS</div><div class="title" style="color:${PALETTE[results[0].p.idx]}">${esc(results[0].p.name)}!</div>`;
}
// What the phones need to know.
function publish() {
  if (!net) return;
  const pl = {};
  for (const p of players.values()) if (!p.bot) pl[p.id] = { i: p.idx, s: p.score, o: p.playing && !p.alive ? 1 : 0, w: p.playing ? 0 : 1, t: (game && game.notes && game.notes[p.id]) || '' };
  net.send({ t: 'state', s: {
    ph: phase, len: matchLen, total: GAMES.length, n: players.size, bots: [...players.values()].filter((p) => p.bot).length, pl,
    g: gameDef && phase !== 'lobby' && phase !== 'final' ? { n: gameDef.name, how: gameDef.how, btn: gameDef.btn, pad: gameDef.pad === false ? 0 : 1, flick: gameDef.id === 'copycat' ? 1 : 0, i: gi + 1, of: playlist.length } : null,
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
    if (p) { p.input.x = msg.x; p.input.y = msg.y; p.input.a = msg.a; }
  } else if (msg.t === 'cmd' && msg.cap) {
    if (msg.a === 'start') startMatch();
    else if (msg.a === 'addbot') addBot();
    else if (msg.a === 'delbot') removeBot();
    else if (msg.a === 'lobby') backToLobby();
    else if (msg.a === 'len') cycleLen();
  }
}

$('logo').innerHTML = [...'RUMPUS!'].map((ch, i) => `<span style="background:${PALETTE[[0, 1, 2, 4, 6, 8, 9][i]]}">${ch}</span>`).join('');
$('b-start').onclick = () => (phase === 'lobby' ? startMatch() : backToLobby());
$('b-len').onclick = cycleLen;
$('b-pick').onclick = () => {
  $('picker').innerHTML = '<h2>Play one game</h2><div class="grid">' + GAMES.map((d, i) => `<button data-i="${i}">${esc(d.name)}</button>`).join('') + '</div><button id="b-close">Close</button>';
  show('picker', true);
};
$('picker').onclick = (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) startMatch(GAMES[+i]); else if (e.target.id === 'b-close') show('picker', false); };
$('b-bot').onclick = addBot;
$('b-unbot').onclick = removeBot;
$('b-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
function unlock() { if (window.Sfx) window.Sfx.unlock(); show('sound', false); }
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', (e) => {
  unlock();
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
  const saved = Net.store('rumpus-host') || {};
  net = Net.connect((api) => api.send({ t: 'host', code: saved.code, token: saved.token }), onMsg, (on) => show('conn', !on));
  hud();
  // The game always advances in 1/60 s steps, so it plays the same on a slow TV as on a fast one.
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000) * SPEED;
    last = now;
    while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.RUMPUS = { get phase() { return phase; }, get game() { return gameDef && gameDef.id; }, get gi() { return gi; }, players, addBot, startMatch, GAMES };
})();
