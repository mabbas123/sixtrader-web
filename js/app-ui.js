/*
 * 6 Trader — realistic app screen renderer.
 * Renders live-updating mock screens of the 6 Trader app into any element
 * with [data-app-screen="watchlist|chart|orders|positions|brokers|web"].
 * All prices are illustrative demo data generated in the browser.
 */
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Demo market model ----------
  const SYMBOLS = [
    { s: 'XAUUSD', n: 'Gold vs US Dollar', p: 2648.35, d: 2, v: 0.0009 },
    { s: 'EURUSD', n: 'Euro vs US Dollar', p: 1.08542, d: 5, v: 0.00025 },
    { s: 'GBPUSD', n: 'Pound vs US Dollar', p: 1.27318, d: 5, v: 0.0003 },
    { s: 'BTCUSD', n: 'Bitcoin vs US Dollar', p: 97412.5, d: 1, v: 0.0016 },
    { s: 'US30', n: 'Wall Street 30', p: 44218.4, d: 1, v: 0.0007 },
    { s: 'USDJPY', n: 'US Dollar vs Yen', p: 151.884, d: 3, v: 0.0003 },
    { s: 'NAS100', n: 'US Tech 100', p: 21342.7, d: 1, v: 0.0009 },
    { s: 'ETHUSD', n: 'Ethereum vs US Dollar', p: 3684.2, d: 2, v: 0.0018 },
  ];

  let seed = 6;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  SYMBOLS.forEach((m) => {
    m.open = m.p * (1 - (rand() - 0.45) * 0.012);
    m.spark = [];
    let x = m.open;
    for (let i = 0; i < 40; i++) {
      x *= 1 + (rand() - 0.48) * m.v * 2;
      m.spark.push(x);
    }
    m.p = x;
    m.dir = 0;
    m.candles = makeCandles(m, 90);
  });

  function makeCandles(m, count) {
    const out = [];
    let c = m.p * (1 - 0.02);
    for (let i = 0; i < count; i++) {
      const o = c;
      const drift = Math.sin(i / 9) * 0.35 + 0.08;
      c = o * (1 + (rand() - 0.5 + drift * 0.18) * m.v * 5);
      const h = Math.max(o, c) * (1 + rand() * m.v * 2.2);
      const l = Math.min(o, c) * (1 - rand() * m.v * 2.2);
      out.push({ o, h, l, c });
    }
    const last = out[out.length - 1];
    const scale = m.p / last.c;
    out.forEach((k) => { k.o *= scale; k.h *= scale; k.l *= scale; k.c *= scale; });
    return out;
  }

  function tick() {
    SYMBOLS.forEach((m) => {
      const prev = m.p;
      m.p *= 1 + (Math.random() - 0.495) * m.v;
      m.dir = m.p > prev ? 1 : -1;
      m.spark.push(m.p);
      if (m.spark.length > 40) m.spark.shift();
      const last = m.candles[m.candles.length - 1];
      last.c = m.p;
      last.h = Math.max(last.h, m.p);
      last.l = Math.min(last.l, m.p);
      if (Math.random() < 0.06) {
        m.candles.push({ o: m.p, h: m.p, l: m.p, c: m.p });
        m.candles.shift();
      }
    });
  }

  const fmt = (m, x) => x.toLocaleString('en-US', { minimumFractionDigits: m.d, maximumFractionDigits: m.d });
  const spread = (m) => m.p * m.v * 0.35;
  const chg = (m) => ((m.p - m.open) / m.open) * 100;
  const bySym = (s) => SYMBOLS.find((m) => m.s === s);

  // ---------- Canvas helpers ----------
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }

  function drawSpark(cv, m) {
    const { ctx, w, h } = fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const d = m.spark;
    const min = Math.min(...d), max = Math.max(...d);
    const up = chg(m) >= 0;
    ctx.beginPath();
    d.forEach((v, i) => {
      const x = (i / (d.length - 1)) * w;
      const y = h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.strokeStyle = up ? '#22c55e' : '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, up ? 'rgba(34,197,94,.28)' : 'rgba(239,68,68,.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }

  function drawCandles(cv, m, opts = {}) {
    const { ctx, w, h } = fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const axis = opts.axis !== false ? 46 : 0;
    const cw = w - axis;
    const list = m.candles.slice(-(opts.count || 48));
    let min = Infinity, max = -Infinity;
    list.forEach((k) => { min = Math.min(min, k.l); max = Math.max(max, k.h); });
    const pad = (max - min) * 0.12;
    min -= pad; max += pad;
    const Y = (v) => h - ((v - min) / (max - min)) * h;

    // grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.font = '500 9px Manrope, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    for (let i = 1; i < 5; i++) {
      const y = Math.round((h / 5) * i) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
      if (axis) ctx.fillText(fmt(m, max - ((max - min) / 5) * i), cw + 5, y + 3);
    }

    // moving average
    const step = cw / list.length;
    ctx.beginPath();
    list.forEach((k, i) => {
      const from = Math.max(0, i - 8);
      const slice = list.slice(from, i + 1);
      const avg = slice.reduce((a, b) => a + b.c, 0) / slice.length;
      const x = i * step + step / 2;
      i ? ctx.lineTo(x, Y(avg)) : ctx.moveTo(x, Y(avg));
    });
    ctx.strokeStyle = 'rgba(168,85,247,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // candles
    const bw = Math.max(1.5, step * 0.62);
    list.forEach((k, i) => {
      const x = i * step + step / 2;
      const up = k.c >= k.o;
      ctx.strokeStyle = ctx.fillStyle = up ? '#22c55e' : '#ef4444';
      ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, Y(k.h)); ctx.lineTo(Math.round(x) + 0.5, Y(k.l)); ctx.stroke();
      const top = Y(Math.max(k.o, k.c));
      const bh = Math.max(1, Math.abs(Y(k.o) - Y(k.c)));
      ctx.fillRect(x - bw / 2, top, bw, bh);
    });

    // last price line
    const ly = Y(m.p);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(34,211,238,0.8)';
    ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(cw, ly); ctx.stroke();
    ctx.setLineDash([]);
    if (axis) {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cw, ly - 8, axis, 16);
      ctx.fillStyle = '#04141a';
      ctx.font = '700 9px Manrope, sans-serif';
      ctx.fillText(fmt(m, m.p), cw + 4, ly + 3);
    }
  }

  // ---------- Screen templates ----------
  const statusBar = () => `
    <div class="ui-status"><span>9:41</span><span class="ui-status-r">
      <i class="sig"></i><i class="wifi"></i><i class="bat"></i></span></div>`;

  const tabBar = (active) => {
    const tabs = [
      ['watchlist', 'Markets', '<path d="M3 17l5-5 4 4 8-8" />'],
      ['chart', 'Chart', '<path d="M6 4v16M12 8v12M18 2v18" />'],
      ['orders', 'Trade', '<path d="M12 5v14M5 12h14" />'],
      ['positions', 'Account', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'],
    ];
    return `<nav class="ui-tabs">${tabs.map(([k, label, d]) => `
      <span class="${k === active ? 'on' : ''}"><svg viewBox="0 0 24 24">${d}</svg>${label}</span>`).join('')}</nav>`;
  };

  const brandHead = (title, right = '') => `
    <header class="ui-head"><div class="ui-head-l"><img src="assets/icon.png" alt="" /><b>${title}</b></div>${right}</header>`;

  const T = {
    watchlist() {
      return `${statusBar()}${brandHead('Markets', '<span class="ui-chip live">● Live</span>')}
        <div class="ui-search">⌕ Search symbols</div>
        <div class="ui-seg"><span class="on">Favorites</span><span>Forex</span><span>Metals</span><span>Crypto</span></div>
        <ul class="ui-list">${SYMBOLS.slice(0, 7).map((m) => `
          <li data-sym="${m.s}"><div class="ui-sym"><b>${m.s}</b><small>${m.n}</small></div>
          <canvas class="ui-spark"></canvas>
          <div class="ui-q"><b data-f="bid"></b><small data-f="chg"></small></div></li>`).join('')}
        </ul>${tabBar('watchlist')}`;
    },
    chart(el) {
      const s = el.dataset.symbol || 'XAUUSD';
      return `${statusBar()}<header class="ui-head"><div class="ui-head-l"><span class="ui-back">‹</span><div><b>${s}</b><small data-sym-name></small></div></div><span class="ui-chip">H1</span></header>
        <div class="ui-price" data-sym="${s}"><b data-f="bid"></b><small data-f="chg"></small></div>
        <div class="ui-tf"><span>M1</span><span>M5</span><span>M15</span><span class="on">H1</span><span>H4</span><span>D1</span></div>
        <div class="ui-chart" data-sym="${s}"><canvas class="ui-candles"></canvas></div>
        <div class="ui-ind"><span><i style="background:#a855f7"></i>MA 9</span><span>Vol</span><span>RSI 58.2</span></div>
        <div class="ui-trade" data-sym="${s}"><button class="sell"><small>SELL</small><b data-f="bid"></b></button><button class="buy"><small>BUY</small><b data-f="ask"></b></button></div>
        ${tabBar('chart')}`;
    },
    orders() {
      const s = 'EURUSD';
      return `${statusBar()}${brandHead('New order', '<span class="ui-chip">Market</span>')}
        <div class="ui-price" data-sym="${s}"><b data-f="bid"></b><small>${s} · Euro vs US Dollar</small></div>
        <div class="ui-chart small" data-sym="${s}"><canvas class="ui-candles" data-count="32" data-axis="0"></canvas></div>
        <div class="ui-field"><label>Volume (lots)</label><div class="ui-step"><span>−</span><b>0.50</b><span>+</span></div></div>
        <div class="ui-row2">
          <div class="ui-field"><label>Stop loss</label><div class="ui-in red">1.08210</div></div>
          <div class="ui-field"><label>Take profit</label><div class="ui-in green">1.09140</div></div>
        </div>
        <div class="ui-meta"><span>Margin req.</span><b>$1,085.42</b></div>
        <div class="ui-meta"><span>Risk / reward</span><b class="g">1 : 1.8</b></div>
        <div class="ui-trade" data-sym="${s}"><button class="sell"><small>SELL</small><b data-f="bid"></b></button><button class="buy"><small>BUY</small><b data-f="ask"></b></button></div>
        ${tabBar('orders')}`;
    },
    positions() {
      return `${statusBar()}${brandHead('Account', '<span class="ui-chip">#40281 · Live</span>')}
        <div class="ui-balance"><small>Equity</small><b data-equity>$25,482.16</b><span class="g" data-pnl>+$482.16 today</span></div>
        <div class="ui-stats"><div><small>Balance</small><b>$25,000.00</b></div><div><small>Free margin</small><b>$22,904.10</b></div><div><small>Margin lvl</small><b class="c">988%</b></div></div>
        <div class="ui-risk"><div class="ui-risk-top"><span>Account risk</span><b>Low · 2.1%</b></div><div class="ui-bar"><i style="width:21%"></i></div></div>
        <h4 class="ui-sub">Open positions <span>3</span></h4>
        <ul class="ui-pos">
          <li data-sym="XAUUSD" data-side="1" data-entry="2639.10" data-lots="0.3"><div><b>XAUUSD</b><small class="g">BUY 0.30</small></div><div class="ui-q"><b data-f="pl"></b><small data-f="bid"></small></div></li>
          <li data-sym="EURUSD" data-side="-1" data-entry="1.08690" data-lots="1"><div><b>EURUSD</b><small class="r">SELL 1.00</small></div><div class="ui-q"><b data-f="pl"></b><small data-f="bid"></small></div></li>
          <li data-sym="NAS100" data-side="1" data-entry="21290.4" data-lots="0.5"><div><b>NAS100</b><small class="g">BUY 0.50</small></div><div class="ui-q"><b data-f="pl"></b><small data-f="bid"></small></div></li>
        </ul>${tabBar('positions')}`;
    },
    brokers() {
      const b = [
        ['Atlas Markets', 'Live · London', 'live', true],
        ['Northgate FX', 'Live · Cyprus', 'live', false],
        ['Meridian Prime', 'Live · Dubai', 'live', false],
        ['6 Trader Demo', 'Demo · Practice', 'demo', false],
      ];
      return `${statusBar()}<header class="ui-head"><div class="ui-head-l"><span class="ui-back">‹</span><b>Select broker</b></div></header>
        <div class="ui-search">⌕ Search approved brokers</div>
        <div class="ui-secure"><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>Verified HTTPS endpoints only</div>
        <ul class="ui-brokers">${b.map(([n, sub, k, on], i) => `
          <li class="${on ? 'on' : ''}"><span class="ui-blogo" style="--h:${260 + i * 35}">${n[0]}</span><div><b>${n}</b><small>${sub}</small></div>
          <span class="ui-tag ${k}">${k === 'live' ? 'LIVE' : 'DEMO'}</span>${on ? '<span class="ui-check">✓</span>' : ''}</li>`).join('')}
        </ul>
        <div class="ui-field"><label>Account number</label><div class="ui-in">40281</div></div>
        <div class="ui-field"><label>Password</label><div class="ui-in">••••••••••</div></div>
        <button class="ui-cta">Connect to Atlas Markets</button>`;
    },
    ai() {
      return `${statusBar()}${brandHead('AI assistant', '<span class="ui-chip live">● MCP</span>')}
        <div class="ui-ai">
          <div class="ai-msg me">Summarise gold for me and check my risk.</div>
          <div class="ai-msg bot"><b>XAUUSD</b> is up <span class="g">+0.6%</span> today, trading above the H1 MA 9. Your open gold position is <span class="g">in profit</span>; account risk is <b>low (2.1%)</b>.</div>
          <div class="ui-chart small" data-sym="XAUUSD"><canvas class="ui-candles" data-count="28" data-axis="0"></canvas></div>
          <div class="ai-msg me">Prepare a buy 0.10 with SL 1%.</div>
          <div class="ai-msg bot">Order ready: <b>BUY 0.10 XAUUSD</b>, SL −1%, TP +2%. Please confirm.</div>
          <div class="ai-confirm"><span>Cancel</span><b>Confirm order</b></div>
        </div>
        <div class="ui-search">✦ Ask anything about markets…</div>
        ${tabBar('chart')}`;
    },
    web() {
      return `<div class="w-top"><div class="w-brand"><img src="assets/icon.png" alt="" /><b>6 Trader</b><span>Web Terminal</span></div>
          <div class="w-tabs"><span class="on">XAUUSD</span><span>EURUSD</span><span>BTCUSD</span><span>+</span></div>
          <div class="w-acct"><span class="ui-chip live">● Atlas Markets</span><b data-equity>$25,482.16</b></div></div>
        <div class="w-body">
          <aside class="w-watch"><h5>Market watch</h5><ul class="ui-list compact">${SYMBOLS.map((m) => `
            <li data-sym="${m.s}"><div class="ui-sym"><b>${m.s}</b></div><div class="ui-q"><b data-f="bid"></b><small data-f="chg"></small></div></li>`).join('')}</ul></aside>
          <main class="w-main">
            <div class="w-chart-head" data-sym="XAUUSD"><b>XAUUSD · H1</b><span data-f="bid"></span><small data-f="chg"></small>
              <div class="w-tools"><span>Indicators</span><span>Draw</span><span>⤢</span></div></div>
            <div class="ui-chart w" data-sym="XAUUSD"><canvas class="ui-candles" data-count="80"></canvas></div>
            <table class="w-table"><thead><tr><th>Symbol</th><th>Type</th><th>Lots</th><th>Entry</th><th>Price</th><th>P/L</th></tr></thead>
              <tbody>
                <tr data-sym="XAUUSD" data-side="1" data-entry="2639.10" data-lots="0.3"><td>XAUUSD</td><td class="g">Buy</td><td>0.30</td><td>2,639.10</td><td data-f="bid"></td><td data-f="pl"></td></tr>
                <tr data-sym="EURUSD" data-side="-1" data-entry="1.08690" data-lots="1"><td>EURUSD</td><td class="r">Sell</td><td>1.00</td><td>1.08690</td><td data-f="bid"></td><td data-f="pl"></td></tr>
                <tr data-sym="NAS100" data-side="1" data-entry="21290.4" data-lots="0.5"><td>NAS100</td><td class="g">Buy</td><td>0.50</td><td>21,290.4</td><td data-f="bid"></td><td data-f="pl"></td></tr>
              </tbody></table>
          </main>
          <aside class="w-order"><h5>Order ticket</h5>
            <div class="ui-seg"><span class="on">Market</span><span>Limit</span><span>Stop</span></div>
            <div class="ui-field"><label>Volume</label><div class="ui-step"><span>−</span><b>0.30</b><span>+</span></div></div>
            <div class="ui-field"><label>Stop loss</label><div class="ui-in red">2,624.00</div></div>
            <div class="ui-field"><label>Take profit</label><div class="ui-in green">2,688.00</div></div>
            <div class="ui-trade col" data-sym="XAUUSD"><button class="buy"><small>BUY</small><b data-f="ask"></b></button><button class="sell"><small>SELL</small><b data-f="bid"></b></button></div>
          </aside>
        </div>`;
    },
  };

  // ---------- Mount + update ----------
  const screens = [];

  function contractSize(s) {
    if (s === 'XAUUSD') return 100;
    if (['EURUSD', 'GBPUSD'].includes(s)) return 100000;
    if (s === 'USDJPY') return 100000 / 151; // approx. USD per point
    return 1;
  }

  function update(el) {
    el.querySelectorAll('[data-sym]').forEach((row) => {
      const m = bySym(row.dataset.sym);
      if (!m) return;
      const set = (f, txt, cls) => row.querySelectorAll(`:scope [data-f="${f}"]`).forEach((n) => {
        if (n.closest('[data-sym]') !== row) return;
        n.textContent = txt;
        if (cls !== undefined) n.className = cls;
      });
      const c = chg(m);
      set('bid', fmt(m, m.p), m.dir > 0 ? 'up' : 'dn');
      set('ask', fmt(m, m.p + spread(m)));
      set('chg', (c >= 0 ? '+' : '') + c.toFixed(2) + '%', c >= 0 ? 'g' : 'r');
      if (row.dataset.entry) {
        const pl = (m.p - parseFloat(row.dataset.entry)) * parseFloat(row.dataset.side) * parseFloat(row.dataset.lots) * contractSize(m.s);
        set('pl', (pl >= 0 ? '+$' : '−$') + Math.abs(pl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pl >= 0 ? 'g' : 'r');
      }
      const sp = row.querySelector(':scope > canvas.ui-spark');
      if (sp) drawSpark(sp, m);
    });
    el.querySelectorAll('.ui-chart').forEach((box) => {
      const cv = box.querySelector('canvas');
      drawCandles(cv, bySym(box.dataset.sym), { count: +(cv.dataset.count || 48), axis: cv.dataset.axis !== '0' });
    });
    const nm = el.querySelector('[data-sym-name]');
    if (nm) nm.textContent = bySym(el.dataset.symbol || 'XAUUSD').n;
  }

  function mount(el) {
    const kind = el.dataset.appScreen;
    if (!T[kind] || el.dataset.mounted) return;
    if (el.querySelector('img')) return; // real screenshot supplied — leave it alone
    el.dataset.mounted = '1';
    el.classList.add('ui', 'ui-' + kind);
    el.innerHTML = T[kind](el);
    const rec = { el, visible: false };
    screens.push(rec);
    update(el);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((ents) => ents.forEach((e) => { rec.visible = e.isIntersecting; })).observe(el);
    } else rec.visible = true;
  }

  function loop() {
    if (document.hidden) return;
    tick();
    screens.forEach((r) => { if (r.visible) update(r.el); });
  }

  function watch(el) {
    if (el.dataset.mounted) return;
    el.dataset.mounted = '1';
    const rec = { el, visible: true };
    screens.push(rec);
    update(el);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((ents) => ents.forEach((e) => { rec.visible = e.isIntersecting; })).observe(el);
    }
  }

  function init() {
    document.querySelectorAll('[data-app-screen]').forEach(mount);
    document.querySelectorAll('[data-live]').forEach(watch);
    if (!reduceMotion) setInterval(loop, 900);
    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => screens.forEach((r) => update(r.el)), 150);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => screens.forEach((r) => update(r.el)));
  }

  window.SixTraderUI = { mount, watch, symbols: SYMBOLS, fmt, chg };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
