// RUMPUS! on a phone: join a room, then a thumb pad and one big button.
(function () {
  const $ = (id) => document.getElementById(id);
  const PALETTE = ['#E8474C', '#F58B2A', '#F6C624', '#8CCB3F', '#2FA866', '#1FB8AC', '#3FA9F5', '#4F6BEA', '#9461E0', '#F26FAE', '#A8754A', '#56627A'];
  const COLORS = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Teal', 'Sky', 'Blue', 'Purple', 'Pink', 'Brown', 'Slate'];
  const ANIMALS = ['Cat', 'Rabbit', 'Owl', 'Elephant', 'Goat', 'Camel', 'Turtle', 'Lion', 'Parrot', 'Sheep', 'Hedgehog', 'Giraffe'];
  const ORD = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const saved = Net.store('rumpus-me') || {};
  let net = null, me = null, myName = '', state = null, cap = null, joinedOnce = false;

  const qc = new URLSearchParams(location.search).get('c');
  $('f-code').value = (qc || saved.code || '').toUpperCase().slice(0, 4);
  $('f-name').value = saved.name || '';

  function join() {
    const code = $('f-code').value.toUpperCase().trim(), name = $('f-name').value.trim();
    if (code.length !== 4) return void ($('err').textContent = 'Type the 4 letters shown on the TV.');
    if (!name) return void ($('err').textContent = 'Type your name.');
    $('err').textContent = '';
    if (net) net.close();
    net = Net.connect(
      (api) => { lastSent = ''; api.send({ t: 'join', code, name, pid: saved.code === code ? saved.pid : '' }); },
      onMsg,
      (on) => $('lost').classList.toggle('hide', on || !joinedOnce));
  }
  $('b-join').onclick = join;
  $('f-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });

  function onMsg(m) {
    if (m.t === 'joined') {
      me = m.pid; myName = m.name; joinedOnce = true;
      saved.code = m.code; saved.pid = m.pid; saved.name = m.name;
      Net.store('rumpus-me', saved);
      $('joinbox').classList.add('hide');
      $('pad').classList.remove('hide');
      render();
    } else if (m.t === 'error') {
      $('err').textContent = m.msg;
      if (!joinedOnce && net) { net.close(); net = null; }
      else { $('pad').classList.add('hide'); $('joinbox').classList.remove('hide'); joinedOnce = false; saved.pid = ''; if (net) { net.close(); net = null; } }
    } else if (m.t === 'roster') { cap = m.cap; render(); }
    else if (m.t === 'state') { state = m.s; render(); }
    else if (m.t === 'msg') { if (m.m && m.m.out && navigator.vibrate) navigator.vibrate([80, 40, 160]); }
    else if (m.t === 'kicked') location.reload();
  }

  function render() {
    if (!me) return;
    const s = state || { ph: 'lobby', pl: {} }, mine = (s.pl && s.pl[me]) || { i: 0, s: 0 }, isCap = cap === me;
    document.documentElement.style.setProperty('--me', PALETTE[mine.i]);
    $('who').textContent = `${myName} · ${COLORS[mine.i]} ${ANIMALS[mine.i]}`;
    $('score').textContent = mine.s || 0;
    const g = s.g, noBtn = g && !g.btn, noPad = g && !g.pad;
    $('abtn').textContent = noBtn ? '' : (g ? g.btn : 'Jump').toUpperCase();
    $('btnzone').classList.toggle('off', !!noBtn); $('stickzone').classList.toggle('off', !!noPad);
    $('padlbl').textContent = noPad ? 'NOT USED IN THIS GAME' : g && g.flick ? 'FLICK THE ARROWS' : 'DRAG TO MOVE';
    const how = { sling: 'Pull back anywhere, aim with your ring on the TV, let go.', hold: 'Hold anywhere to crouch. Let go to jump.', flick: 'Swipe up to push your sled. Faster goes further.' };
    const use = g ? how[g.m] || [g.pad ? (g.flick ? 'Thumb pad: flick' : 'Thumb pad: move') : '', g.btn ? 'Big button: ' + g.btn : ''].filter(Boolean).join('. ') : '';
    myCol = PALETTE[mine.i];
    setMode(g && g.m && (s.ph === 'intro' || s.ph === 'count' || s.ph === 'play') && !mine.w && !mine.o ? g.m : '');
    let title = '', sub = '', btns = '';
    if (s.ph === 'lobby') {
      title = "You're in!";
      sub = isCap ? 'You are the captain. Press START when everyone is in.' : 'Drag to walk around on the TV. The captain starts the game.';
      if (isCap) btns = `<button data-a="start">START</button><button class="small" data-a="len">Games: ${s.len === s.total ? 'all ' + s.len : s.len || 6}</button><button class="small" data-a="addbot">+ Add a bot</button>${s.bots ? '<button class="small" data-a="delbot">Remove a bot</button>' : ''}`;
    } else if (mine.w && s.ph !== 'final') { title = 'Nearly there'; sub = 'A game is on. You join in from the next one.'; }
    else if (s.ph === 'intro') { title = s.g.n; sub = s.g.how; }
    else if (s.ph === 'count') { title = 'Get ready!'; sub = mine.t || use; }
    else if (s.ph === 'play') {
      if (mine.o) { title = 'You are out'; sub = 'Watch the TV and cheer someone on.'; }
      else { title = s.g.n; sub = mine.t || 'Eyes on the TV. ' + use; }
    } else if (s.ph === 'result') {
      const r = s.rank && s.rank[me];
      title = r ? (r[0] === 1 ? 'You won that one!' : `You came ${ORD(r[0])}`) : 'Finished';
      sub = r ? `+${r[1]} points` : '';
    } else if (s.ph === 'final') {
      const r = s.rank && s.rank[me];
      title = r && r[0] === 1 ? 'You win!' : `${s.win} wins!`;
      sub = r ? `You finished ${ORD(r[0])} with ${r[1]} points.` : '';
      if (isCap) btns = '<button data-a="lobby">BACK TO LOBBY</button>';
    }
    $('m-title').textContent = title;
    $('m-sub').textContent = sub;
    const bar = $('capbar');
    if (bar.dataset.html !== btns) { bar.dataset.html = btns; bar.innerHTML = btns; }
    bar.classList.toggle('hide', !btns);
  }
  $('capbar').addEventListener('click', (e) => {
    const a = e.target && e.target.dataset && e.target.dataset.a;
    if (a && net) net.send({ t: 'cmd', a });
  });

  // ---------- thumb pad and button ----------
  let ix = 0, iy = 0, ia = 0, lastSent = '', lastT = 0, pending = false;
  function push(now) {
    if (!net || !me) return;
    const t = performance.now();
    if (!now && t - lastT < 33) {
      if (!pending) { pending = true; setTimeout(() => { pending = false; push(); }, 34 - (t - lastT)); }
      return;
    }
    const s = ix.toFixed(2) + ',' + iy.toFixed(2) + ',' + ia;
    if (s === lastSent) return;
    lastSent = s; lastT = t;
    net.send({ t: 'in', x: +ix.toFixed(2), y: +iy.toFixed(2), a: ia });
  }
  const zone = $('stickzone'), base = $('base'), knob = $('knob'), RAD = 58;
  let stickId = null, ox = 0, oy = 0;
  function setKnob(dx, dy) { knob.style.transform = `translate(${dx}px, ${dy}px)`; }
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch {}
    const r = zone.getBoundingClientRect();
    ox = Math.max(80, Math.min(r.width - 80, e.clientX - r.left));
    oy = Math.max(80, Math.min(r.height - 80, e.clientY - r.top));
    base.style.left = ox + 'px'; base.style.top = oy + 'px';
    ox += r.left; oy += r.top;
    move(e);
    wake();
  });
  function move(e) {
    if (e.pointerId !== stickId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > RAD) { dx *= RAD / d; dy *= RAD / d; }
    setKnob(dx, dy);
    ix = dx / RAD; iy = -dy / RAD;
    if (Math.hypot(ix, iy) < 0.12) ix = iy = 0;
    push();
  }
  function end(e) {
    if (e.pointerId !== stickId) return;
    stickId = null; ix = iy = 0; setKnob(0, 0); push(true);
  }
  zone.addEventListener('pointermove', move);
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  const bz = $('btnzone');
  let btnId = null;
  bz.addEventListener('pointerdown', (e) => { btnId = e.pointerId; try { bz.setPointerCapture(e.pointerId); } catch {} ia = 1; bz.classList.add('down'); push(true); wake(); });
  const up = (e) => { if (e.pointerId !== btnId) return; btnId = null; ia = 0; bz.classList.remove('down'); push(true); };
  bz.addEventListener('pointerup', up);
  bz.addEventListener('pointercancel', up);

  // ---------- other ways to play: slingshot, hold and let go, swipe ----------
  const gz = $('gest'), gc = $('gc'), g2 = gc.getContext('2d');
  let mode = '', myCol = '#FF6B5E', gid = null, gsx = 0, gsy = 0, gdx = 0, gdy = 0, gt0 = 0, trail = [], fly = null, raf = 0, maxPull = 150;
  function setMode(m) {
    if (m === mode) return;
    mode = m; gid = null; gdx = gdy = 0; fly = null;
    gz.classList.toggle('hide', !m);
    $('stickzone').style.visibility = $('btnzone').style.visibility = m ? 'hidden' : '';
    stickId = btnId = null; setKnob(0, 0); bz.classList.remove('down');
    ix = iy = ia = 0; push(true);
    if (m) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(draw); }
  function line(x1, y1, x2, y2, c, w) { g2.strokeStyle = c; g2.lineWidth = w; g2.lineCap = 'round'; g2.beginPath(); g2.moveTo(x1, y1); g2.lineTo(x2, y2); g2.stroke(); }
  function dot(x, y, r, c) { g2.fillStyle = c; g2.beginPath(); g2.arc(x, y, r, 0, 6.3); g2.fill(); }
  function label(t, x, y, px, c) { g2.font = `${px}px 'Lilita One', sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillStyle = c; g2.fillText(t, x, y); }
  function draw() {
    raf = 0;
    if (!mode) return;
    const w = gc.clientWidth, h = gc.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2), now = performance.now();
    if (!w || !h) return void kick();
    if (gc.width !== Math.round(w * d) || gc.height !== Math.round(h * d)) { gc.width = Math.round(w * d); gc.height = Math.round(h * d); }
    g2.setTransform(d, 0, 0, d, 0, 0); g2.clearRect(0, 0, w, h);
    const cx = w / 2, held = gid !== null, faint = 'rgba(255, 255, 255, 0.5)';
    if (mode === 'sling') {
      const fy = Math.max(46, h * 0.16), arm = Math.min(70, w * 0.17);
      maxPull = Math.max(90, Math.min(h - fy - 70, 210));
      const px = cx + gdx, py = fy + 16 + gdy, pull = Math.hypot(gdx, gdy) / maxPull;
      line(cx, fy + 86, cx, fy + 150, '#A8754A', 18); line(cx, fy + 86, cx - arm, fy, '#A8754A', 16); line(cx, fy + 86, cx + arm, fy, '#A8754A', 16);
      if (held && pull > 0.1) { g2.setLineDash([4, 12]); line(cx, fy, cx - gdx * 0.7, fy - gdy * 0.7, 'rgba(255, 255, 255, 0.7)', 5); g2.setLineDash([]); }
      line(cx - arm, fy, px - 16, py, '#FFF4DE', 7); line(cx + arm, fy, px + 16, py, '#FFF4DE', 7);
      dot(px, py + 3, 27, 'rgba(0, 0, 0, 0.25)'); dot(px, py, 26, myCol); dot(px - 8, py - 9, 7, 'rgba(255, 255, 255, 0.55)');
      label(held ? 'LET GO TO SHOOT' : 'PULL BACK AND LET GO', cx, h - 26, 17, faint);
    } else if (mode === 'hold') {
      const r = Math.min(w, h) * 0.28, cy = h * 0.5, k = held ? Math.min(1, (now - gt0) / 600) : 0;
      dot(cx, cy + 10, r, 'rgba(0, 0, 0, 0.3)'); dot(cx, cy + (held ? 6 : 0), r, myCol);
      g2.strokeStyle = 'rgba(255, 255, 255, 0.22)'; g2.lineWidth = 12; g2.beginPath(); g2.arc(cx, cy, r + 20, 0, 6.3); g2.stroke();
      if (k > 0) { g2.strokeStyle = '#FFFFFF'; g2.lineCap = 'round'; g2.beginPath(); g2.arc(cx, cy, r + 20, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g2.stroke(); }
      label(held ? 'LET GO!' : 'HOLD', cx, cy + (held ? 6 : 0), Math.max(24, r * 0.42), '#FFFFFF');
      label(held ? (k >= 1 ? 'BIGGEST JUMP' : 'HOLD LONGER TO JUMP HIGHER') : 'HOLD, THEN LET GO TO JUMP', cx, h - 26, 16, faint);
    } else if (mode === 'flick') {
      const by = h * 0.72;
      line(cx - 74, 22, cx - 74, h - 60, 'rgba(255, 255, 255, 0.12)', 4); line(cx + 74, 22, cx + 74, h - 60, 'rgba(255, 255, 255, 0.12)', 4);
      for (let i = 0; i < 3; i++) { const y = by - 110 - i * 46 - ((now / 14) % 46), a = Math.max(0, Math.min(1, (by - 100 - y) / 60, (y - 20) / 60)) * 0.5; line(cx - 22, y + 18, cx, y, `rgba(255, 255, 255, ${a})`, 7); line(cx + 22, y + 18, cx, y, `rgba(255, 255, 255, ${a})`, 7); }
      let sx = cx + gdx, sy = by + gdy;
      if (fly) { const t = (now - fly.t) / 1000; if (t > 0.7) fly = null; else if (t < 0.4) { sx = cx + fly.x + fly.vx * t; sy = by + fly.y + fly.vy * t; } else { sx = cx; sy = by + (0.7 - t) * 240; } }
      dot(sx, sy + 5, 40, 'rgba(0, 0, 0, 0.3)'); dot(sx, sy, 40, myCol); g2.strokeStyle = '#FFFFFF'; g2.lineWidth = 6; g2.beginPath(); g2.arc(sx, sy, 31, 0, 6.3); g2.stroke();
      label('SWIPE UP TO SLIDE', cx, h - 26, 17, faint);
    }
    if (held || fly || mode === 'flick') kick();
  }
  gz.addEventListener('pointerdown', (e) => {
    if (gid !== null || !mode) return;
    gid = e.pointerId;
    try { gz.setPointerCapture(e.pointerId); } catch {}
    gsx = e.clientX; gsy = e.clientY; gdx = gdy = 0; gt0 = performance.now(); trail = [{ x: gsx, y: gsy, t: gt0 }]; fly = null;
    if (mode === 'hold') { ia = 1; push(true); }
    else if (mode === 'sling') { ix = iy = 0; ia = 1; push(true); }
    kick(); wake();
  });
  gz.addEventListener('pointermove', (e) => {
    if (e.pointerId !== gid) return;
    gdx = e.clientX - gsx; gdy = e.clientY - gsy;
    if (mode === 'sling') {
      const d = Math.hypot(gdx, gdy);
      if (d > maxPull) { gdx *= maxPull / d; gdy *= maxPull / d; }
      ix = gdx / maxPull; iy = -gdy / maxPull; push();
    } else if (mode === 'flick') {
      const t = performance.now();
      trail.push({ x: e.clientX, y: e.clientY, t });
      while (trail.length > 2 && t - trail[0].t > 160) trail.shift();
    } else gdx = gdy = 0;
    kick();
  });
  function gestEnd(e, cancelled) {
    if (e.pointerId !== gid) return;
    gid = null;
    if (mode === 'hold') { ia = 0; push(true); }
    else if (mode === 'sling') { if (cancelled) ix = iy = 0; ia = 0; push(true); } // the pull stays in the message, so the TV knows where the shot goes
    else if (mode === 'flick' && !cancelled) {
      const a = trail[0], t = performance.now(), dx = e.clientX - a.x, dy = e.clientY - a.y, len = Math.hypot(dx, dy), ms = Math.max(30, t - a.t);
      if (len > 22 && dy < 0) {
        const pw = Math.max(0.12, Math.min(1, (len / ms) * 1000 / 2400));
        ix = (dx / len) * pw; iy = (-dy / len) * pw; ia = 1; push(true);
        setTimeout(() => { ia = 0; push(true); }, 140);
        fly = { t, x: gdx, y: gdy, vx: (dx / len) * (500 + pw * 1500), vy: (dy / len) * (500 + pw * 1500) };
        if (navigator.vibrate) navigator.vibrate(20);
      }
    }
    gdx = gdy = 0; kick();
  }
  gz.addEventListener('pointerup', (e) => gestEnd(e, false));
  gz.addEventListener('pointercancel', (e) => gestEnd(e, true));
  window.addEventListener('resize', kick);

  document.addEventListener('contextmenu', (e) => e.preventDefault());
  // No zooming: iPhones ignore the "no zoom" page setting, so double taps and pinches are stopped here.
  const typing = (el) => el && el.closest && el.closest('input, button');
  document.addEventListener('touchstart', (e) => { if (e.touches.length > 1 || !typing(e.target)) e.preventDefault(); }, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastEnd < 350 && !typing(e.target)) e.preventDefault(); lastEnd = now; }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  // let go of everything if the phone goes to another app
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ix = iy = ia = 0; stickId = btnId = gid = null; gdx = gdy = 0; setKnob(0, 0); bz.classList.remove('down'); push(true); } });

  // keep the phone awake while playing
  let lock = null;
  function wake() {
    if (lock || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => (lock = null)); }).catch(() => {});
  }
})();
