// WebSocket connection with automatic reconnect, plus a clock that matches the server's.
(function () {
  const BASE = String(window.GAME_SERVER || '').replace(/\/+$/, '') || location.origin;

  function connect(onOpen, onMessage, onStatus) {
    let ws = null;
    let tries = 0;
    let closedByUs = false;
    let best = Infinity;
    const api = {
      send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); },
      close() { closedByUs = true; if (ws) ws.close(); },
      offset: 0, // server time minus local time
      now() { return Date.now() + api.offset; },
      open: false,
    };
    let pingAt = 0;
    function ping() { if (ws && ws.readyState === 1) { pingAt = Date.now(); ws.send('{"t":"ping"}'); } }
    function open() {
      ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/ws');
      ws.onopen = () => {
        tries = 0; best = Infinity; api.open = true;
        onStatus && onStatus(true);
        onOpen(api);
        ping(); setTimeout(ping, 600); setTimeout(ping, 1800);
      };
      ws.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'pong') {
          // keep the measurement with the shortest round trip: it is the most accurate
          const rt = Date.now() - pingAt;
          if (rt < best) { best = rt; api.offset = m.now + rt / 2 - Date.now(); }
          return;
        }
        if (m.now && best === Infinity) api.offset = m.now - Date.now();
        onMessage(m, api);
      };
      ws.onclose = () => {
        api.open = false;
        onStatus && onStatus(false);
        if (closedByUs) return;
        tries++;
        setTimeout(open, Math.min(4000, 400 * tries));
      };
      ws.onerror = () => {};
    }
    open();
    setInterval(ping, 15000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && ws && ws.readyState > 1) open();
    });
    return api;
  }

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      if (val === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(val));
    } catch {
      return null;
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  window.Net = { connect, store, esc, BASE };
})();
