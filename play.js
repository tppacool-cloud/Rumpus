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
    const use = g ? [g.pad ? (g.flick ? 'Thumb pad: flick' : 'Thumb pad: move') : '', g.btn ? 'Big button: ' + g.btn : ''].filter(Boolean).join('. ') : '';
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
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  // No zooming: iPhones ignore the "no zoom" page setting, so double taps and pinches are stopped here.
  const typing = (el) => el && el.closest && el.closest('input, button');
  document.addEventListener('touchstart', (e) => { if (e.touches.length > 1 || !typing(e.target)) e.preventDefault(); }, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastEnd < 350 && !typing(e.target)) e.preventDefault(); lastEnd = now; }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  // let go of everything if the phone goes to another app
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ix = iy = ia = 0; stickId = btnId = null; setKnob(0, 0); bz.classList.remove('down'); push(true); } });

  // keep the phone awake while playing
  let lock = null;
  function wake() {
    if (lock || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => (lock = null)); }).catch(() => {});
  }
})();
