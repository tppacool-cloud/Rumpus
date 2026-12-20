// RUMPUS! game server: serves the web pages and passes messages between the TV and the phones.
//   npm install
//   npm start            -> http://localhost:3000
// The 3D game itself runs in the TV's browser. Phones send their thumb pad and button here,
// and this server hands them straight to the TV. Every file sits in this one folder.

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const PORT = Number(process.env.PORT) || 3000;
const DIR = __dirname;
const MAX_PLAYERS = 12;
const rooms = new Map(); // code -> room

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
};
// Only these files are served to browsers (the server's own code stays private).
const PUBLIC = new Set(['index.html', 'host.html', 'play.html', 'config.js', 'net.js', 'sfx.js',
  'three.bundle.js', 'world.js', 'chars.js', 'host.js', 'play.js', 'game-tiledrop.js', 'kit.js', 'games-a.js', 'games-b.js', 'games-c.js', 'games-d.js', 'env.js', 'sets.js', 'lilita.woff2', 'nunito.woff2']);
const ROUTES = { '/': 'index.html', '/host': 'host.html', '/play': 'play.html', '/join': 'play.html' };

// Finds this computer's address on the home network (virtual adapters ranked last).
const VIRTUAL = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|vbox|docker|br-|virbr|Loopback|Bluetooth|utun|tailscale|zerotier|ham|vpn|tap|tun/i;
const WIFI = /wi-?fi|wlan|wireless|^en0$|^en1$|^wl/i;
function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || a.address.startsWith('169.254.')) continue;
      let score = 0;
      if (WIFI.test(name)) score += 10;
      else if (/ethernet|^eth|^en/i.test(name)) score += 6;
      if (VIRTUAL.test(name)) score -= 20;
      if (a.address.startsWith('192.168.56.')) score -= 20;
      if (a.address.startsWith('192.168.')) score += 3;
      else if (a.address.startsWith('10.')) score += 2;
      found.push({ ip: a.address, score });
    }
  }
  return found.sort((x, y) => y.score - x.score).map((x) => x.ip);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('Access-Control-Allow-Origin', '*'); // lets pages hosted elsewhere (Netlify) use this server
  try {
    if (url.pathname === '/api/info') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ lan: lanAddresses().map((ip) => `http://${ip}:${PORT}`), port: PORT, local: !process.env.RENDER }));
    }
    if (url.pathname === '/api/qr') {
      const text = (url.searchParams.get('u') || '').slice(0, 300);
      const svg = await QRCode.toString(text, { type: 'svg', margin: 1, color: { dark: '#2B2140', light: '#FFFFFF' } });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      return res.end(svg);
    }
    if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
    if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
    const rel = ROUTES[url.pathname] || url.pathname.replace(/^\/+/, '');
    if (!PUBLIC.has(rel)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    fs.readFile(path.join(DIR, rel), (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(rel)] || 'application/octet-stream',
        // the 3D library is only kept by the browser when asked for by version (?v=3), so a new build never meets an old copy
        'Cache-Control': /\.woff2$/.test(rel) || (rel === 'three.bundle.js' && url.searchParams.get('v')) ? 'public, max-age=86400' : 'no-cache',
      });
      res.end(data);
    });
  } catch (e) {
    res.writeHead(500); res.end('error');
  }
});

// ---------- rooms ----------
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function makeRoom() {
  let code;
  do { code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); } while (rooms.has(code));
  const room = {
    code, token: Math.random().toString(36).slice(2, 12), hosts: new Set(),
    players: new Map(), // pid -> { id, name, idx, socks:Set, on, offAt }
    state: null, lastActive: Date.now(),
  };
  rooms.set(code, room);
  return room;
}
function send(ws, msg) { if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); }
function captain(room) {
  for (const p of room.players.values()) if (p.on) return p.id;
  return null;
}
function roster(room) {
  const msg = JSON.stringify({
    t: 'roster', cap: captain(room),
    players: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, idx: p.idx, on: p.on })),
  });
  for (const ws of room.hosts) send(ws, msg);
  for (const p of room.players.values()) for (const ws of p.socks) send(ws, msg);
}
function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Player';
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));
  ws.ctx = null;

  ws.on('message', (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const t = msg.t;
    if (t === 'ping') return send(ws, { t: 'pong', now: Date.now() });

    // ----- the TV -----
    if (t === 'host') {
      let room = rooms.get(String(msg.code || '').toUpperCase());
      if (!room || room.token !== msg.token) room = makeRoom();
      ws.ctx = { code: room.code, role: 'host' };
      room.hosts.add(ws);
      send(ws, { t: 'host:ok', code: room.code, token: room.token, now: Date.now() });
      return roster(room);
    }
    // ----- a phone joining -----
    if (t === 'join') {
      const code = String(msg.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'error', msg: `No game found with code ${code || '?'}.` });
      let p = room.players.get(String(msg.pid || ''));
      if (!p) {
        if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'This room is full (12 players).' });
        const used = new Set([...room.players.values()].map((x) => x.idx));
        let idx = 0;
        while (used.has(idx)) idx++;
        p = { id: Math.random().toString(36).slice(2, 10), name: cleanName(msg.name), idx, socks: new Set(), on: true, offAt: 0 };
        room.players.set(p.id, p);
      } else if (msg.name) p.name = cleanName(msg.name);
      p.on = true;
      p.socks.add(ws);
      ws.ctx = { code, role: 'player', pid: p.id };
      room.lastActive = Date.now();
      send(ws, { t: 'joined', code, pid: p.id, name: p.name, idx: p.idx, now: Date.now() });
      if (room.state) send(ws, { t: 'state', s: room.state });
      return roster(room);
    }

    const c = ws.ctx;
    if (!c) return;
    const room = rooms.get(c.code);
    if (!room) return;

    if (c.role === 'player') {
      // thumb pad and button: straight to the TV
      if (t === 'in') {
        const m = `{"t":"in","p":"${c.pid}","x":${+msg.x || 0},"y":${+msg.y || 0},"a":${msg.a ? 1 : 0}}`;
        for (const h of room.hosts) send(h, m);
      } else if (t === 'cmd') {
        room.lastActive = Date.now();
        const m = JSON.stringify({ t: 'cmd', p: c.pid, cap: captain(room) === c.pid, a: String(msg.a || '').slice(0, 20), v: msg.v });
        for (const h of room.hosts) send(h, m);
      }
      return;
    }
    // from the TV
    if (t === 'state') {
      room.state = msg.s;
      room.lastActive = Date.now();
      const m = JSON.stringify({ t: 'state', s: msg.s });
      for (const p of room.players.values()) for (const s of p.socks) send(s, m);
    } else if (t === 'to') {
      const p = room.players.get(msg.p);
      if (p) for (const s of p.socks) send(s, { t: 'msg', m: msg.m });
    } else if (t === 'kick') {
      const p = room.players.get(msg.p);
      if (p) {
        for (const s of p.socks) { send(s, { t: 'kicked' }); s.ctx = null; }
        room.players.delete(msg.p);
        roster(room);
      }
    }
  });

  ws.on('close', () => {
    const c = ws.ctx;
    if (!c) return;
    const room = rooms.get(c.code);
    if (!room) return;
    if (c.role === 'host') return void room.hosts.delete(ws);
    const p = room.players.get(c.pid);
    if (!p) return;
    p.socks.delete(ws);
    if (p.socks.size === 0) { p.on = false; p.offAt = Date.now(); roster(room); }
  });
});

// Keep connections alive, drop players who left the lobby, and clean up old rooms.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    let changed = false;
    const inLobby = !room.state || room.state.ph === 'lobby';
    for (const [pid, p] of room.players) {
      if (!p.on && inLobby && now - p.offAt > 45000) { room.players.delete(pid); changed = true; }
    }
    if (changed) roster(room);
    if ((room.hosts.size === 0 && now - room.lastActive > 60 * 60 * 1000) || now - room.lastActive > 6 * 60 * 60 * 1000) rooms.delete(code);
  }
}, 15000);

server.listen(PORT, () => {
  const ips = lanAddresses();
  console.log('\n  RUMPUS! is running.\n');
  console.log(`  On this computer (TV / host):  http://localhost:${PORT}/host`);
  if (ips.length) console.log(`  Phones on the same Wi-Fi:      http://${ips[0]}:${PORT}`);
  console.log(`\n  Quick check: open http://${ips[0] || 'YOUR-IP'}:${PORT}/healthz on a phone. It should say "ok".`);
  console.log('\n  Press Ctrl+C to stop.\n');
});
