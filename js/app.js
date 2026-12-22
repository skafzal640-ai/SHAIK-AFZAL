/* ============================================================
   CanopyAI — Biodiversity Intelligence Platform (front-end prototype)
   OOTY HACKS 2026 · Mission 02 · Beyond the Canopy
   Pure vanilla JS + Canvas. No build step, no dependencies.
   All data and "inference" are simulated for demonstration.
   ============================================================ */
(function () {
  'use strict';
  const D = window.CanopyData;
  const C = D.COLORS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Math.round(n).toLocaleString('en-IN');
  const pct = v => Math.round(v * 100) + '%';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const FONT = 'Inter, system-ui, sans-serif';
  const clsColor = c => ({ known: C.known, amber: C.amber, unknown: C.unknown, noise: '#94A3B8' }[c] || C.known);

  const state = {
    view: 'overview',
    obs: 'thrush',
    mode: 'full',
    noiseFilter: false,
    obsList: Object.assign({}, D.OBSERVATIONS),
    obsOrder: D.OBS_ORDER.slice(),
    clusters: D.buildClusters(),
    clusterFilter: 'all',
    selectedCluster: null,
    hoverCluster: null,
    mapFilter: 'all',
    selectedNode: null,
    kpi: Object.assign({}, D.BASE_KPI),
    queue: D.QUEUE.slice(),
    newPoints: [],
    simCount: 0,
    pipeToken: 0,
    kpiAnimated: false,
    play: { on: false, t: 0, startWall: 0, startT: 0, raf: 0, ctx: null, master: null }
  };
  const obs = () => state.obsList[state.obs];

  /* ------------------------------------------------------------
     Utilities
  ------------------------------------------------------------ */
  function setupCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function pill(ctx, text, x, y, color, font) {
    ctx.font = font || ('600 10px ' + FONT);
    const w = ctx.measureText(text).width + 10, h = 16;
    ctx.fillStyle = 'rgba(8,16,12,.9)';
    roundRect(ctx, x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = color; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 5, y + h / 2 + .5);
    ctx.textBaseline = 'alphabetic';
    return w;
  }
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function nowStr() {
    return new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·');
  }
  function animateNumber(el, to, formatter, from) {
    const start = performance.now(), dur = 900, f0 = from == null ? 0 : from;
    function step(now) {
      const p = clamp((now - start) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = formatter(f0 + (to - f0) * e);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------
     Navigation
  ------------------------------------------------------------ */
  const TITLES = {
    overview: ['Mission Control', 'Live overview of the Nilgiri Biosphere sensor network'],
    lab: ['Multimodal Analysis Lab', 'Audio + vision + ecological context, fused and explained'],
    clusters: ['Open-Set & Novelty Explorer', 'Self-supervised embeddings reveal what we do not yet have a name for'],
    trends: ['Ecological Trends', 'How biodiversity varies with elevation, humidity and time of day']
  };
  function go(view) {
    stopPlay();
    state.view = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
    $('#view-title').textContent = TITLES[view][0];
    $('#view-sub').textContent = TITLES[view][1];
    $('#sidebar').classList.remove('open');
    window.scrollTo({ top: 0 });
    render();
  }
  function render() {
    if (state.view === 'overview') { renderKPIs(); renderQueue(); renderMapFilters(); initMap(); }
    if (state.view === 'lab') renderLab();
    if (state.view === 'clusters') { renderClusterPanel(); initScatter(); }
    if (state.view === 'trends') renderTrends();
  }
  function handleGo(g) {
    if (g.view === 'lab') { state.obs = g.obs; go('lab'); }
    else if (g.view === 'clusters') { state.selectedCluster = g.cluster; go('clusters'); }
  }

  /* ------------------------------------------------------------
     OVERVIEW — KPIs, queue, bio-map
  ------------------------------------------------------------ */
  const novelCount = () => state.clusters.filter(c => c.cls === 'unknown' && c.status !== 'reclassified').length;
  function renderKPIs() {
    const k = state.kpi;
    const items = [
      { label: 'Signals analysed', val: k.signals, f: fmt, sub: 'acoustic + visual · last 30 days', accent: C.known, bar: 78 },
      { label: 'Known species identified', val: k.known, f: v => Math.round(v), sub: 'of 62 regionally expected', accent: C.known, bar: k.known / 62 * 100 },
      { label: 'Novel clusters flagged', val: novelCount(), f: v => Math.round(v), sub: 'awaiting expert review', accent: C.unknown, bar: novelCount() * 18 },
      { label: 'Noise filtered', val: k.noise, f: v => v.toFixed(1) + '%', sub: 'wind · rain · machinery', accent: '#94A3B8', bar: k.noise }
    ];
    const wrap = $('#kpis');
    wrap.innerHTML = items.map((it, i) => `
      <div class="card kpi" style="--accent:${it.accent}">
        <div class="kpi-label">${it.label}</div>
        <div class="kpi-value" id="kpi-${i}">0</div>
        <div class="kpi-sub">${it.sub}</div>
        <div class="kpi-bar"><b style="width:0" data-w="${clamp(it.bar, 4, 100)}"></b></div>
      </div>`).join('');
    items.forEach((it, i) => {
      const el = $('#kpi-' + i);
      if (state.kpiAnimated) el.textContent = it.f(it.val); else animateNumber(el, it.val, it.f);
    });
    state.kpiAnimated = true;
    setTimeout(() => $$('.kpi-bar b').forEach(b => b.style.width = b.dataset.w + '%'), 40);
  }

  function renderQueue() {
    const q = state.queue.slice().sort((a, b) => b.score - a.score);
    $('#queue-count').textContent = q.length + ' open';
    $('#queue').innerHTML = q.map((it, i) => `
      <div class="q-item" data-i="${i}" style="--accent:${clsColor(it.cls)}">
        <div class="q-rank">${i + 1}</div>
        <div><div class="q-title">${esc(it.title)}</div><div class="q-meta">${esc(it.meta)}</div></div>
        <div class="q-score">${it.score.toFixed(2)}<small>${it.cls === 'noise' ? 'alert' : 'novelty'}</small></div>
      </div>`).join('');
    $$('#queue .q-item').forEach(el => el.addEventListener('click', () => handleGo(q[+el.dataset.i].go)));
  }

  function renderMapFilters() {
    $$('#map-filters .chip').forEach(c => c.classList.toggle('active', c.dataset.f === state.mapFilter));
  }

  const mapS = { off: null, key: '', raf: 0, hover: null, pos: [] };
  function drawMapBase(ctx, w, h) {
    ctx.fillStyle = '#08100C'; ctx.fillRect(0, 0, w, h);
    let g = ctx.createRadialGradient(w * .5, h * .45, 10, w * .5, h * .45, w * .7);
    g.addColorStop(0, 'rgba(16,185,129,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(16,185,129,.05)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    const peaks = [[.62, .32, 1.0], [.24, .30, .9], [.36, .20, .7], [.78, .50, .8], [.70, .70, .55], [.17, .62, .6], [.50, .56, .7]];
    const k = 0.04 * Math.min(w, h);
    peaks.forEach(([px, py, sz], pi) => {
      for (let i = 7; i >= 1; i--) {
        const r = i * k * sz;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + .05; a += .06) {
          const rr = r * (1 + .12 * Math.sin(3 * a + pi) + .07 * Math.sin(5 * a + pi * 2));
          const x = px * w + Math.cos(a) * rr * 1.25, y = py * h + Math.sin(a) * rr * .9;
          a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        if (i === 7) { ctx.fillStyle = 'rgba(16,185,129,.035)'; ctx.fill(); }
        ctx.strokeStyle = 'rgba(16,185,129,' + (0.07 + (8 - i) * 0.03).toFixed(3) + ')';
        ctx.lineWidth = 1; ctx.stroke();
      }
    });
    // river
    ctx.strokeStyle = 'rgba(56,189,248,.22)'; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(w * .30, h * .24); ctx.bezierCurveTo(w * .22, h * .45, w * .30, h * .55, w * .18, h * .80);
    ctx.stroke();
    // places
    D.PLACES.forEach(p => {
      ctx.fillStyle = p.big ? 'rgba(230,241,236,.7)' : 'rgba(139,163,152,.75)';
      ctx.font = (p.big ? '600 11px ' : '500 10px ') + FONT;
      ctx.fillText(p.name, p.x * w - ctx.measureText(p.name).width / 2, p.y * h);
    });
    // compass + scale
    ctx.fillStyle = 'rgba(139,163,152,.8)'; ctx.font = '600 10px ' + FONT;
    ctx.fillText('N', w - 24, 22); ctx.strokeStyle = 'rgba(139,163,152,.6)';
    ctx.beginPath(); ctx.moveTo(w - 20, 44); ctx.lineTo(w - 20, 28); ctx.moveTo(w - 24, 32); ctx.lineTo(w - 20, 27); ctx.lineTo(w - 16, 32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, h - 16); ctx.lineTo(74, h - 16); ctx.moveTo(14, h - 20); ctx.lineTo(14, h - 12); ctx.moveTo(74, h - 20); ctx.lineTo(74, h - 12); ctx.stroke();
    ctx.fillText('~5 km', 24, h - 22);
  }

  function initMap() {
    cancelAnimationFrame(mapS.raf);
    const loop = now => {
      if (state.view !== 'overview') return;
      drawMap(now);
      mapS.raf = requestAnimationFrame(loop);
    };
    mapS.raf = requestAnimationFrame(loop);
  }
  function drawMap(now) {
    const cv = $('#bio-map'); const s = setupCanvas(cv); if (!s) return;
    const { ctx, w, h, dpr } = s;
    const key = w + 'x' + h;
    if (mapS.key !== key) {
      const off = document.createElement('canvas'); off.width = Math.round(w * dpr); off.height = Math.round(h * dpr);
      const o = off.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0); drawMapBase(o, w, h);
      mapS.off = off; mapS.key = key;
    }
    ctx.clearRect(0, 0, w, h); ctx.drawImage(mapS.off, 0, 0, w, h);
    mapS.pos = [];
    D.NODES.forEach(n => {
      if (state.mapFilter !== 'all' && n.type !== state.mapFilter) return;
      const x = n.x * w, y = n.y * h, col = clsColor(n.status);
      mapS.pos.push({ n, x, y });
      if (n.anomaly) {
        const p = ((now + hashStr(n.id) % 1000) % 1800) / 1800;
        ctx.strokeStyle = col; ctx.globalAlpha = (1 - p) * .8; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 8 + p * 24, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 20);
      glow.addColorStop(0, col + '66'); glow.addColorStop(1, col + '00');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.strokeStyle = '#04100A'; ctx.lineWidth = 1.5;
      if (n.type === 'audio') {
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 10, -.9, .9); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 10, Math.PI - .9, Math.PI + .9); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (state.selectedNode === n.id || (mapS.hover && mapS.hover.id === n.id)) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.stroke();
      }
    });
    ctx.font = '500 10px ' + FONT; ctx.fillStyle = 'rgba(139,163,152,.9)';
    ctx.fillText('● audio recorder   ◆ camera trap', w - 190, h - 14);
  }

  function nodeAt(e) {
    const r = $('#bio-map').getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 18;
    mapS.pos.forEach(p => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } });
    return { best, x, y };
  }
  function bindMap() {
    const cv = $('#bio-map'), tip = $('#map-tip');
    cv.addEventListener('mousemove', e => {
      const { best, x, y } = nodeAt(e);
      mapS.hover = best ? best.n : null;
      cv.style.cursor = best ? 'pointer' : 'default';
      if (best) {
        const n = best.n;
        tip.innerHTML = `<b>${n.id} · ${esc(n.name)}</b><br><span class="muted">${n.type === 'audio' ? 'Audio recorder' : 'Camera trap'} · ${fmt(n.elev)} m</span><br>Top signal: ${esc(n.top)}`;
        tip.style.left = Math.min(x + 14, cv.clientWidth - 230) + 'px'; tip.style.top = (y + 14) + 'px'; tip.style.opacity = 1;
      } else tip.style.opacity = 0;
    });
    cv.addEventListener('mouseleave', () => { tip.style.opacity = 0; mapS.hover = null; });
    cv.addEventListener('click', e => {
      const { best } = nodeAt(e);
      if (best) { state.selectedNode = best.n.id; renderNodeDetail(best.n); }
    });
    $$('#map-filters .chip').forEach(c => c.addEventListener('click', () => { state.mapFilter = c.dataset.f; renderMapFilters(); }));
  }
  function renderNodeDetail(n) {
    const el = $('#node-detail');
    const stLabel = { known: 'Known species activity', amber: 'Ambiguous signals', unknown: 'Unknown / novel signals', noise: 'Noise / alert' }[n.status];
    el.hidden = false;
    el.innerHTML = `
      <div class="card-h"><h3>${n.id} · ${esc(n.name)}</h3><span class="tag" style="--c:${clsColor(n.status)}">${stLabel}</span></div>
      <div class="kv">
        <div><b>Sensor</b>${n.type === 'audio' ? 'Audio recorder' : 'Camera trap'}</div>
        <div><b>Elevation</b>${fmt(n.elev)} m</div>
        <div><b>Humidity</b>${n.hum}% RH</div>
        <div><b>Signals (30 d)</b>${fmt(n.signals)}</div>
        <div><b>Top detection</b>${esc(n.top)}</div>
        <div><b>Battery</b>${n.batt}%</div>
        <div><b>Last sync</b>${n.last}</div>
      </div>
      ${n.obs ? `<div style="margin-top:14px"><button class="btn primary" id="node-open">Open latest observation in Analysis Lab →</button></div>` : ''}`;
    if (n.obs) $('#node-open').addEventListener('click', () => { state.obs = n.obs; go('lab'); });
  }

  /* ------------------------------------------------------------
     MULTIMODAL LAB — analysis model
  ------------------------------------------------------------ */
  function analyze(o, mode) {
    const useA = mode !== 'image', useI = mode !== 'audio', blur = mode === 'blur';
    const qa = o.audio.q == null ? 1 : o.audio.q, qi = o.image.q == null ? 1 : o.image.q;
    let wA = useA ? .4 * qa : 0, wI = useI ? .4 * qi : 0, wM = .2;
    let ia = o.audio.conf, ii = o.image.conf;
    if (blur) { ii *= .4; wI *= .5; }
    const sum = wA + wI + wM;
    const fused = (wA * ia + wI * ii + wM * o.meta.plaus) / sum;
    const wn = wA + wI;
    const nov = wn ? (wA * o.audio.nov + wI * o.image.nov) / wn : 0;
    let verdict, score;
    if (o.kind === 'noise') { verdict = 'noise'; score = useA ? .96 : .82; }
    else if (nov > .6) { verdict = 'unknown'; score = nov; }
    else if (fused >= .72) { verdict = 'known'; score = fused; }
    else { verdict = 'ambiguous'; score = fused; }
    return { verdict, score, fused, nov, useA, useI, blur, ia, ii, na: o.audio.nov, ni: o.image.nov, w: { a: wA / sum, i: wI / sum, m: wM / sum } };
  }
  const VERDICT = {
    known: { label: 'Known species', color: C.known },
    unknown: { label: 'Unknown · novel', color: C.unknown },
    ambiguous: { label: 'Ambiguous · review', color: C.amber },
    noise: { label: 'Environmental noise', color: '#94A3B8' }
  };

  function renderLab() {
    const sel = $('#obs-select');
    sel.innerHTML = state.obsOrder.map(k => `<option value="${k}">${esc(state.obsList[k].id)} — ${esc(state.obsList[k].title)}</option>`).join('');
    sel.value = state.obs;
    const o = obs();
    $('#obs-meta').textContent = `${o.site} · ${o.time} · ${fmt(o.elev)} m · ${o.hum}% RH · ${o.temp}°C`;
    $('#noise-toggle').checked = state.noiseFilter;
    $$('#modality-modes .chip').forEach(c => c.classList.toggle('active', c.dataset.m === state.mode));
    buildSpectro(); drawSpectro(); drawCam(); renderFusion();
    $('#time-readout').textContent = state.play.t.toFixed(1) + ' s / 12.0 s';
  }

  /* ---------------- Spectrogram ---------------- */
  const spec = { off: null, key: '' };
  const gauss = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  function cmap(v) {
    v = clamp(v, 0, 1);
    const st = [[0, 7, 14, 11], [.3, 10, 52, 40], [.62, 16, 185, 129], [.85, 110, 231, 183], [1, 236, 255, 245]];
    for (let i = 1; i < st.length; i++) {
      if (v <= st[i][0]) {
        const a = st[i - 1], b = st[i], t = (v - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
      }
    }
    return st[st.length - 1].slice(1);
  }
  function eventIntensity(e, t, s, f) {
    switch (e.pattern) {
      case 'trill': {
        const fc = (e.f0 + e.f1) / 2 + (e.f1 - e.f0) / 2 * Math.sin(2 * Math.PI * 9 * t);
        return gauss(f - fc, 130) + .3 * gauss(f - 1.5 * fc, 160);
      }
      case 'pulse': {
        const gate = Math.sin(2 * Math.PI * 14 * t) > .15 ? 1 : .08;
        return gate * gauss(f - (e.f0 + e.f1) / 2, (e.f1 - e.f0) / 3);
      }
      case 'grunt': {
        const fund = e.f0 * (1 + .18 * Math.sin(2 * Math.PI * 3 * t));
        let v = 0;
        for (let k = 1; k <= 7 && k * fund <= e.f1 * 1.3; k++) v += gauss(f - k * fund, 50 + k * 14) / Math.sqrt(k);
        return v;
      }
      case 'sweep': {
        const fc = e.f0 + (e.f1 - e.f0) * s;
        return gauss(f - fc, 120);
      }
      default: { // whistle
        const fc = e.f0 + (e.f1 - e.f0) * Math.pow(s, .8);
        return gauss(f - fc, 105) + .35 * gauss(f - 2 * fc, 150);
      }
    }
  }
  function buildSpectro() {
    const o = obs(), key = o.id + '|' + state.noiseFilter;
    if (spec.key === key && spec.off) return;
    const W = 480, H = 200;
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const octx = off.getContext('2d'); const img = octx.createImageData(W, H);
    const r = D.mulberry32(hashStr(o.id));
    const fl = state.noiseFilter, nz = o.noise, nk = fl ? .07 : 1;
    for (let y = 0; y < H; y++) {
      const f = (1 - y / H) * 8000;
      for (let x = 0; x < W; x++) {
        const t = x / W * 12;
        let v = (fl ? .035 : .05) + (fl ? .03 : .05) * r();
        v += nk * nz.wind * (Math.exp(-f / 450) * (.75 + .25 * Math.sin(t * 1.7 + f / 400)) + .15 * Math.exp(-f / 2600));
        v += nk * nz.rain * (r() < .32 ? (.15 + .5 * r()) * (f > 800 ? 1 : .5) : .02);
        if (nz.chainsaw) {
          const gate = Math.sin(t * 3.1) > -.2 ? 1 : .15;
          let s = 0;
          for (let k = 1; k <= 16; k++) s += gauss(f - k * 240, 38) / Math.pow(k, .45);
          v += nk * nz.chainsaw * gate * s * .55;
        }
        let ev = 0;
        for (let i = 0; i < o.events.length; i++) {
          const e = o.events[i];
          if (t < e.t0 - .05 || t > e.t1 + .05) continue;
          const s = clamp((t - e.t0) / (e.t1 - e.t0), 0, 1);
          ev += eventIntensity(e, t, s, f) * Math.pow(Math.sin(Math.PI * s), .6);
        }
        v += ev * (fl ? 1.05 : .95);
        const c = cmap(v), p = (y * W + x) * 4;
        img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    spec.off = off; spec.key = key;
  }
  function drawSpectro() {
    const cv = $('#spectro'); const s = setupCanvas(cv); if (!s || !spec.off) return;
    const { ctx, w, h } = s; const o = obs();
    const L = 40, B = 22, T = 6, R = 8, pw = w - L - R, ph = h - T - B;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#08100C'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(spec.off, L, T, pw, ph);
    ctx.font = '10px ' + FONT; ctx.fillStyle = C.muted; ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let f = 0; f <= 8; f += 2) {
      const y = T + ph * (1 - f / 8);
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke();
      ctx.fillText(f + ' kHz', 2, Math.min(y + 3, T + ph - 2));
    }
    for (let t = 0; t <= 12; t += 2) {
      const x = L + pw * t / 12;
      ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke();
      ctx.fillText(t + 's', x - 6, h - 7);
    }
    const X = t => L + pw * t / 12, Y = f => T + ph * (1 - f / 8000);
    // noise band annotations
    if (!state.noiseFilter) {
      if (o.noise.wind > .3) {
        ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(148,163,184,.75)'; ctx.strokeRect(L + 1, Y(650), pw - 2, Y(0) - Y(650));
        ctx.setLineDash([]); pill(ctx, 'Wind rumble 0–600 Hz', L + 6, Y(650) - 19, '#94A3B8');
      }
      if (o.noise.rain > .3) pill(ctx, 'Rain speckle (broadband)', L + pw - 138, T + 6, '#94A3B8');
      if (o.noise.chainsaw > .3) pill(ctx, 'Chainsaw harmonics', L + pw - 126, T + 28, '#94A3B8');
    } else {
      pill(ctx, 'Noise separation ON · wind / rain stripped', L + 6, T + 6, C.known);
    }
    // events + overlaps
    const ev = o.events;
    ev.forEach((e, i) => {
      ev.forEach((e2, j) => {
        if (j <= i) return;
        const t0 = Math.max(e.t0, e2.t0), t1 = Math.min(e.t1, e2.t1);
        const f0 = Math.max(e.f0, e2.f0), f1 = Math.min(e.f1, e2.f1);
        if (t0 < t1 && f0 < f1) {
          ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(X(t0), Y(f1), X(t1) - X(t0), Y(f0) - Y(f1));
          ctx.setLineDash([2, 2]); ctx.strokeStyle = '#fff'; ctx.strokeRect(X(t0), Y(f1), X(t1) - X(t0), Y(f0) - Y(f1)); ctx.setLineDash([]);
        }
      });
    });
    const labelled = {};
    ev.forEach(e => {
      const col = clsColor(e.cls);
      const x = X(e.t0), y = Y(e.f1 + 250), bw = X(e.t1) - x, bh = Y(e.f0 - 250) - y;
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]); ctx.strokeRect(x, y, bw, bh); ctx.setLineDash([]);
      const overlap = ev.some(e2 => e2 !== e && e2.t0 < e.t1 && e.t0 < e2.t1 && e2.f0 < e.f1 && e.f0 < e2.f1);
      const first = !labelled[e.label]; labelled[e.label] = true;
      const txt = (first ? e.label + ' · ' : '') + pct(e.conf) + (overlap ? ' ⇄' : '');
      ctx.font = '600 10px ' + FONT; const tw = ctx.measureText(txt).width + 10;
      pill(ctx, txt, clamp(x, L, L + pw - tw), y > T + 20 ? y - 18 : y + bh + 2, col);
    });
    // playhead
    const px = X(state.play.t);
    ctx.strokeStyle = '#D1FAE5'; ctx.lineWidth = 1.6; ctx.shadowColor = C.known; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(px, T); ctx.lineTo(px, T + ph); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#D1FAE5'; ctx.beginPath(); ctx.moveTo(px - 5, T); ctx.lineTo(px + 5, T); ctx.lineTo(px, T + 7); ctx.fill();
    // missing modality overlay
    if (state.mode === 'image') {
      ctx.fillStyle = 'rgba(8,16,12,.84)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#94A3B8'; ctx.font = '600 14px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('Audio modality missing', w / 2, h / 2 - 4);
      ctx.font = '12px ' + FONT; ctx.fillText('Fusion falls back to vision + ecological prior', w / 2, h / 2 + 16); ctx.textAlign = 'left';
    }
  }
  function bindSpectro() {
    const cv = $('#spectro');
    cv.addEventListener('mousedown', e => {
      const r = cv.getBoundingClientRect(), L = 40, R = 8, pw = r.width - L - R;
      const t = clamp((e.clientX - r.left - L) / pw * 12, 0, 12);
      const was = state.play.on; if (was) stopPlay();
      state.play.t = t; drawSpectro(); $('#time-readout').textContent = t.toFixed(1) + ' s / 12.0 s';
      if (was) startPlay();
    });
    $('#noise-toggle').addEventListener('change', e => {
      state.noiseFilter = e.target.checked;
      const was = state.play.on; if (was) stopPlay();
      buildSpectro(); drawSpectro();
      toast(state.noiseFilter ? 'Wind / rain stripped — vocalisations stand out' : 'Raw audio restored');
      if (was) startPlay();
    });
    $('#play-btn').addEventListener('click', () => state.play.on ? stopPlay() : startPlay());
  }

  /* ---------------- Playback (Web Audio synthesis of the mock events) ---------------- */
  function startPlay() {
    const p = state.play; if (p.on) return;
    if (state.mode === 'image') { toast('Audio modality is switched off'); return; }
    if (p.t >= 11.95) p.t = 0;
    p.on = true; p.startWall = performance.now(); p.startT = p.t;
    $('#play-btn').textContent = '❚❚ Pause'; $('#play-btn').classList.add('active');
    try { audioStart(p.t); } catch (e) { /* audio optional */ }
    const tick = () => {
      if (!p.on) return;
      p.t = p.startT + (performance.now() - p.startWall) / 1000;
      if (p.t >= 12) { p.t = 0; stopPlay(); drawSpectro(); $('#time-readout').textContent = '0.0 s / 12.0 s'; return; }
      drawSpectro(); $('#time-readout').textContent = p.t.toFixed(1) + ' s / 12.0 s';
      p.raf = requestAnimationFrame(tick);
    };
    p.raf = requestAnimationFrame(tick);
  }
  function stopPlay() {
    const p = state.play; p.on = false; cancelAnimationFrame(p.raf);
    const b = $('#play-btn'); if (b) { b.textContent = '▶ Play'; b.classList.remove('active'); }
    try { if (p.master) { p.master.disconnect(); p.master = null; } } catch (e) { /* noop */ }
  }
  function audioStart(t0) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const p = state.play; if (!p.ctx) p.ctx = new AC();
    const ctx = p.ctx; if (ctx.resume) ctx.resume();
    const now = ctx.currentTime + .03, o = obs();
    const master = ctx.createGain(); master.gain.value = .6; master.connect(ctx.destination); p.master = master;
    o.events.forEach(e => {
      if (e.t1 <= t0) return;
      const st = Math.max(e.t0, t0) - t0, en = e.t1 - t0;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = e.pattern === 'pulse' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(e.f0, now + st);
      osc.frequency.linearRampToValueAtTime(e.pattern === 'grunt' ? e.f0 * 1.15 : e.f1, now + en);
      g.gain.setValueAtTime(0, now + st); g.gain.linearRampToValueAtTime(.07, now + st + .08); g.gain.linearRampToValueAtTime(0, now + en);
      if (e.pattern === 'pulse' || e.pattern === 'trill') {
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = e.pattern === 'pulse' ? 14 : 9; lg.gain.value = .05;
        lfo.connect(lg); lg.connect(g.gain); lfo.start(now + st); lfo.stop(now + en + .05);
      }
      osc.connect(g); g.connect(master); osc.start(now + st); osc.stop(now + en + .05);
    });
    if (!state.noiseFilter && (o.noise.wind > .05 || o.noise.rain > .05)) {
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const mk = (type, freq, gain) => {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f); f.connect(g); g.connect(master); src.start(now); src.stop(now + 12 - t0);
      };
      mk('lowpass', 450, .22 * o.noise.wind); mk('highpass', 2500, .05 * o.noise.rain);
    }
  }

  /* ---------------- Camera-trap viewer (procedural scenes) ---------------- */
  function ell(ctx, x, y, rx, ry, rot, fill) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, Math.max(rx, .5), Math.max(ry, .5), rot || 0, 0, Math.PI * 2); ctx.fill();
  }
  function leaf(ctx, r, w, h, region, colA) {
    const x = region[0] * w + r() * (region[2] - region[0]) * w, y = region[1] * h + r() * (region[3] - region[1]) * h;
    ell(ctx, x, y, w * (.025 + r() * .04), h * (.02 + r() * .035), r() * 3, `rgba(${8 + r() * 18 | 0},${40 + r() * 40 | 0},${24 + r() * 22 | 0},${colA})`);
  }
  const SCENES = {
    thrush(ctx, w, h, r) {
      ctx.strokeStyle = '#0a120e'; ctx.lineCap = 'round'; ctx.lineWidth = h * .035;
      ctx.beginPath(); ctx.moveTo(0, h * .72); ctx.lineTo(w, h * .55); ctx.stroke();
      const bark = '#0b1511', rim = 'rgba(160,230,200,.16)';
      ell(ctx, w * .585, h * .5, w * .05, h * .07, -.3, '#070d0a');
      ell(ctx, w * .62, h * .41, w * .028, h * .045, 0, '#070d0a');
      ctx.strokeStyle = '#070d0a'; ctx.lineWidth = h * .03; ctx.beginPath(); ctx.moveTo(w * .55, h * .54); ctx.lineTo(w * .48, h * .68); ctx.stroke();
      ctx.fillStyle = '#070d0a'; ctx.beginPath(); ctx.moveTo(w * .645, h * .405); ctx.lineTo(w * .67, h * .42); ctx.lineTo(w * .645, h * .43); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(w * .585, h * .5, w * .05, h * .07, -.3, 3.6, 5.6); ctx.stroke();
      ell(ctx, w * .64, h * .405, w * .005, w * .005, 0, 'rgba(255,255,255,.7)');
      for (let i = 0; i < 9; i++) leaf(ctx, r, w, h, [.46, .44, .58, .66], .9);
    },
    tahr(ctx, w, h, r) {
      const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0] * w, p[1] * h) : ctx.moveTo(p[0] * w, p[1] * h)); ctx.closePath(); ctx.fill(); };
      poly([[0, .62], [.2, .5], [.38, .56], [.6, .44], [.8, .52], [1, .4], [1, 1], [0, 1]], '#0a1812');
      poly([[0, .8], [.3, .7], [.6, .78], [1, .66], [1, 1], [0, 1]], '#08130e');
      const body = '#060b09', rim = 'rgba(160,230,200,.2)';
      ell(ctx, w * .45, h * .56, w * .12, h * .12, 0, body);
      ctx.fillStyle = body; [.36, .41, .5, .55].forEach(x => ctx.fillRect(w * x, h * .62, w * .014, h * .16));
      ctx.strokeStyle = body; ctx.lineWidth = h * .06; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(w * .54, h * .52); ctx.lineTo(w * .58, h * .42); ctx.stroke();
      ell(ctx, w * .595, h * .4, w * .035, h * .03, -.3, body);
      ctx.lineWidth = h * .014; ctx.beginPath(); ctx.moveTo(w * .59, h * .37); ctx.quadraticCurveTo(w * .56, h * .3, w * .52, h * .34); ctx.stroke();
      ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(w * .45, h * .56, w * .12, h * .12, 0, 3.4, 5.5); ctx.stroke();
      ell(ctx, w * .745, h * .64, w * .055, h * .065, 0, body);
      ctx.fillStyle = body; [.71, .74, .77].forEach(x => ctx.fillRect(w * x, h * .68, w * .01, h * .1));
      ell(ctx, w * .79, h * .56, w * .022, h * .028, 0, body);
      poly([[.64, .78], [.67, .62], [.72, .66], [.74, .78]], '#0d1b15');
    },
    macaque(ctx, w, h, r) {
      ctx.strokeStyle = '#0a1510'; ctx.lineCap = 'round'; ctx.lineWidth = w * .07;
      ctx.beginPath(); ctx.moveTo(w * .08, h); ctx.lineTo(w * .4, h * .48); ctx.lineTo(w * .96, h * .2); ctx.stroke();
      const body = '#050908';
      ell(ctx, w * .49, h * .58, w * .1, h * .17, 0, body);
      ctx.strokeStyle = body; ctx.lineWidth = w * .03; ctx.beginPath(); ctx.moveTo(w * .42, h * .5); ctx.lineTo(w * .36, h * .68); ctx.moveTo(w * .56, h * .5); ctx.lineTo(w * .6, h * .68); ctx.stroke();
      ctx.lineWidth = w * .018; ctx.beginPath(); ctx.moveTo(w * .56, h * .72); ctx.bezierCurveTo(w * .72, h * .78, w * .76, h * .6, w * .68, h * .44); ctx.stroke();
      ell(ctx, w * .675, h * .43, w * .02, h * .04, .3, '#0d1512');
      const mane = ctx.createRadialGradient(w * .49, h * .34, 2, w * .49, h * .34, h * .14);
      mane.addColorStop(0, 'rgba(150,170,162,.85)'); mane.addColorStop(.7, 'rgba(100,120,112,.7)'); mane.addColorStop(1, 'rgba(60,80,72,0)');
      ctx.fillStyle = mane; ctx.beginPath(); ctx.arc(w * .49, h * .34, h * .14, 0, 7); ctx.fill();
      ell(ctx, w * .49, h * .35, w * .045, h * .06, 0, body);
      ell(ctx, w * .475, h * .34, w * .006, w * .006, 0, 'rgba(255,255,255,.7)'); ell(ctx, w * .505, h * .34, w * .006, w * .006, 0, 'rgba(255,255,255,.7)');
      for (let i = 0; i < 6; i++) leaf(ctx, r, w, h, [.0, .0, 1, .25], .8);
    },
    frog(ctx, w, h, r) {
      ctx.fillStyle = '#0a130e'; ctx.fillRect(0, h * .5, w, h * .5);
      for (let i = 0; i < 46; i++) leaf(ctx, r, w, h, [0, .5, 1, 1], .85);
      ell(ctx, w * .625, h * .66, w * .05, h * .04, 0, '#1e3329');
      ell(ctx, w * .64, h * .62, w * .014, h * .016, 0, '#2c4a3b');
      ell(ctx, w * .605, h * .62, w * .014, h * .016, 0, '#2c4a3b');
      ell(ctx, w * .64, h * .62, w * .004, w * .004, 0, 'rgba(255,255,255,.5)');
      ctx.strokeStyle = 'rgba(190,230,255,.16)'; ctx.lineWidth = 1;
      for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w * .012, y + h * .09); ctx.stroke(); }
    },
    canopy(ctx, w, h, r) {
      for (let i = 0; i < 60; i++) leaf(ctx, r, w, h, [0, 0, 1, 1], .75);
      ell(ctx, w * .655, h * .235, w * .03, h * .035, .3, '#050908');
      ell(ctx, w * .675, h * .22, w * .016, h * .02, 0, '#050908');
      for (let i = 0; i < 9; i++) leaf(ctx, r, w, h, [.58, .15, .72, .3], .92);
    },
    empty(ctx, w, h, r) {
      ctx.strokeStyle = '#0a1510'; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.lineWidth = w * (.015 + r() * .02); ctx.beginPath(); ctx.moveTo(r() * w, 0); ctx.quadraticCurveTo(r() * w, h * .5, r() * w, h); ctx.stroke(); }
      for (let i = 0; i < 14; i++) leaf(ctx, r, w, h, [0, 0, 1, 1], .6);
      ctx.strokeStyle = 'rgba(190,230,255,.2)'; ctx.lineWidth = 1;
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w * .015, y + h * .1); ctx.stroke(); }
    }
  };
  function drawScene(ctx, w, h, type) {
    const r = D.mulberry32(hashStr(type) + 7);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#12281d'); g.addColorStop(.6, '#0d1b15'); g.addColorStop(1, '#08110d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      const x = r() * w, tw = w * (.02 + r() * .035);
      ctx.fillStyle = `rgba(5,12,9,${.45 + r() * .4})`; ctx.fillRect(x, 0, tw, h * (.7 + r() * .3));
    }
    for (let i = 0; i < 4; i++) {
      const x = r() * w, y = h * (.3 + r() * .5), mg = ctx.createRadialGradient(x, y, 0, x, y, w * .35);
      mg.addColorStop(0, 'rgba(160,210,190,.09)'); mg.addColorStop(1, 'rgba(160,210,190,0)');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
    }
    (SCENES[type] || SCENES.empty)(ctx, w, h, r);
  }
  function drawCam() {
    const cv = $('#camtrap'); const s = setupCanvas(cv); if (!s) return;
    const { ctx, w, h } = s; const o = obs(), mode = state.mode, blur = mode === 'blur';
    ctx.clearRect(0, 0, w, h);
    if (blur) {
      const sw = Math.max(24, Math.round(w / 14)), sh = Math.max(16, Math.round(h / 14));
      const off = document.createElement('canvas'); off.width = sw; off.height = sh;
      drawScene(off.getContext('2d'), sw, sh, o.scene);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, w, h);
    } else drawScene(ctx, w, h, o.scene);
    ctx.fillStyle = 'rgba(0,0,0,.09)'; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .85);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    ctx.font = '500 10px ' + FONT; ctx.fillStyle = 'rgba(190,255,225,.8)';
    ctx.fillText(`${o.site.split(' ')[0]} · ${o.time} · ${fmt(o.elev)} m`, 10, h - 10);
    ctx.fillText('IR · 1080p', w - 62, 16);
    if (mode !== 'audio') {
      o.boxes.forEach(b => {
        const col = clsColor(b.cls), x = b.x * w, y = b.y * h, bw = b.w * w, bh = b.h * h;
        const conf = blur ? b.conf * .4 : b.conf;
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.strokeRect(x, y, bw, bh); ctx.shadowBlur = 0;
        ctx.lineWidth = 3; const cl = Math.min(12, bw / 3);
        [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]].forEach(([cx, cy, dx, dy]) => {
          ctx.beginPath(); ctx.moveTo(cx + dx * cl, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * cl); ctx.stroke();
        });
        const txt = `${b.label} ${pct(conf)}`;
        ctx.font = '600 10px ' + FONT; const tw = ctx.measureText(txt).width + 10;
        const lx = clamp(x, 2, w - tw - 2), ly = y > 22 ? y - 19 : y + bh + 3;
        pill(ctx, txt, lx, ly, col);
        const tag = blur ? 'Low image quality · confidence discounted' : b.tag;
        const amb = /occlusion|low/i.test(tag) || blur;
        ctx.font = '500 9px ' + FONT; const tw2 = ctx.measureText(tag).width + 10;
        pill(ctx, tag, clamp(x, 2, w - tw2 - 2), ly + (y > 22 ? -18 : 18), amb ? C.amber : col, '500 9px ' + FONT);
      });
      if (!o.boxes.length) pill(ctx, 'No animal-shaped region detected', 10, 10, '#94A3B8');
    } else {
      ctx.fillStyle = 'rgba(8,16,12,.86)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#94A3B8'; ctx.font = '600 14px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('Image modality missing', w / 2, h / 2 - 4);
      ctx.font = '12px ' + FONT; ctx.fillText('Fusion falls back to audio + ecological prior', w / 2, h / 2 + 16); ctx.textAlign = 'left';
    }
    const st = $('#img-state');
    st.textContent = mode === 'audio' ? 'Not used' : blur ? 'Blurred' : 'Clear'; st.className = 'badge ' + (mode === 'audio' ? '' : blur ? 'warn' : 'ok');
    $('#cam-caption').textContent = `${o.site} · ${fmt(o.elev)} m · ${o.hum}% RH · ${o.tod}. Bounding boxes show species, confidence, and occlusion handling.`;
  }

  /* ---------------- Fusion engine + XAI ---------------- */
  function renderFusion() {
    const o = obs(), a = analyze(o, state.mode), V = VERDICT[a.verdict];
    const col = v => v > .7 ? C.known : v > .4 ? C.amber : C.unknown;
    const streams = [
      { icon: '≋', name: 'Bioacoustic encoder', on: a.useA, conf: a.ia, nov: a.na, w: a.w.a, note: '' },
      { icon: '◉', name: 'Camera-trap vision encoder', on: a.useI, conf: a.ii, nov: a.ni, w: a.w.i, note: a.blur ? ' · blurred: confidence ×0.4, weight ×0.5' : '' },
      { icon: '⛰', name: 'Ecological metadata prior', on: true, conf: o.meta.plaus, nov: null, w: a.w.m, note: ` · ${fmt(o.elev)} m · ${o.hum}% RH · ${o.tod}` }
    ];
    $('#streams').innerHTML = streams.map(s => `
      <div class="stream ${s.on ? '' : 'off'}">
        <div class="stream-h"><b>${s.icon} ${s.name}</b><span class="mono">${s.on ? pct(s.conf) : '—'}</span></div>
        <div class="bar"><b data-w="${s.on ? s.conf * 100 : 0}" style="width:0;background:${col(s.conf)}"></b></div>
        <div class="stream-note">${s.on ? `weight ${pct(s.w)}${s.nov != null ? ' · novelty ' + s.nov.toFixed(2) : ''}${s.note}` : 'Modality missing — fusion re-weights the remaining evidence'}</div>
      </div>`).join('');
    setTimeout(() => $$('#streams .bar b').forEach(b => b.style.width = b.dataset.w + '%'), 30);

    const ring = $('#core-ring');
    ring.style.setProperty('--c', V.color); ring.style.setProperty('--p', Math.round(a.score * 100));
    ring.innerHTML = `<span>${pct(a.score)}</span><small>${a.verdict === 'unknown' ? 'novelty score' : a.verdict === 'noise' ? 'noise probability' : 'fused confidence'}</small>`;
    const vd = $('#verdict'); vd.style.setProperty('--c', V.color); vd.textContent = V.label;

    const items = o.reasons.filter(r => r.m === 'meta' || (r.m === 'audio' && a.useA) || (r.m === 'image' && a.useI && !a.blur));
    if (a.blur) items.push({ tone: 'warn', t: 'Image is blurred: the vision stream is down-weighted instead of trusted blindly, so a degraded camera cannot overrule good audio.' });
    if (!a.useA) items.push({ tone: 'warn', t: 'Audio stream missing — weights re-normalised; the decision rests on vision and the ecological prior.' });
    if (!a.useI) items.push({ tone: 'warn', t: 'Image stream missing — weights re-normalised; the decision rests on audio and the ecological prior.' });
    const decision = {
      known: `Fused confidence ${a.fused.toFixed(2)} ≥ 0.72 and open-set distance ${a.nov.toFixed(2)} < 0.60 → accept as <b>${esc(o.species)}</b>.`,
      unknown: `Open-set distance ${a.nov.toFixed(2)} ≥ 0.60 from every known prototype, and the signal survives noise filtering → flag as a <b>novel biological signal</b>.`,
      ambiguous: `Fused confidence ${a.fused.toFixed(2)} is below 0.72 but novelty ${a.nov.toFixed(2)} is below 0.60 → <b>defer to a human expert</b> rather than guess.`,
      noise: `Noise probability ${a.score.toFixed(2)} — no biological structure remains after separation.`
    }[a.verdict];
    const rec = {
      known: 'Auto-accepted into the species occurrence log. No action needed.',
      unknown: 'Escalated to the Priority Investigation Queue. Suggested: deploy a second recorder within 200 m, collect 20+ more samples, compare with nearest prototype.',
      ambiguous: 'Routed to an expert annotator. Suggested: request a second sensor confirmation or a clearer camera-trap frame.',
      noise: o.noise.chainsaw > .3 ? 'Excluded from species counts. ⚠ Chainsaw detected inside a protected zone — ranger alert recommended.' : 'Excluded from species counts; kept as an environmental covariate (wind / rain).'
    }[a.verdict];
    const title = { known: `Why “${esc(o.species)}” was accepted`, unknown: 'Why this was flagged as an unknown organism, not noise', ambiguous: 'Why the system is not confident enough to decide', noise: 'Why this was classified as environmental noise' }[a.verdict];
    $('#xai').innerHTML = `
      <h4>✦ Explainable AI · ${title}</h4>
      <ul>${items.map(i => `<li class="${i.tone === 'warn' ? 'warn' : i.tone === 'nov' ? 'nov' : ''}">${esc(i.t)}</li>`).join('')}<li><span>${decision}</span></li></ul>
      <div class="rec"><b>Recommended action.</b> ${rec}</div>`;
  }

  function bindLab() {
    $('#obs-select').addEventListener('change', e => { state.obs = e.target.value; state.play.t = 0; stopPlay(); renderLab(); });
    $$('#modality-modes .chip').forEach(c => c.addEventListener('click', () => {
      state.mode = c.dataset.m;
      $$('#modality-modes .chip').forEach(x => x.classList.toggle('active', x === c));
      if (state.mode === 'image') stopPlay();
      drawSpectro(); drawCam(); renderFusion();
    }));
    bindSpectro();
  }

  /* ------------------------------------------------------------
     OPEN-SET NOVELTY EXPLORER
  ------------------------------------------------------------ */
  const sc = { raf: 0, tip: null, w: 0, h: 0 };
  const PAD = 34;
  const sx = (x, w) => PAD + x * (w - 2 * PAD), sy = (y, h) => PAD + y * (h - 2 * PAD);
  function visibleCluster(c) { return state.clusterFilter === 'all' || c.cls === state.clusterFilter; }
  function initScatter() {
    cancelAnimationFrame(sc.raf);
    $$('#cluster-filters .chip').forEach(c => c.classList.toggle('active', c.dataset.c === state.clusterFilter));
    const loop = now => {
      if (state.view !== 'clusters') return;
      drawScatter(now);
      sc.raf = requestAnimationFrame(loop);
    };
    sc.raf = requestAnimationFrame(loop);
  }
  function drawScatter(now) {
    const cv = $('#scatter'); const s = setupCanvas(cv); if (!s) return;
    const { ctx, w, h } = s; sc.w = w; sc.h = h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#08100C'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(16,185,129,.06)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const x = sx(i / 10, w), y = sy(i / 10, h);
      ctx.beginPath(); ctx.moveTo(x, PAD); ctx.lineTo(x, h - PAD); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(w - PAD, y); ctx.stroke();
    }
    ctx.fillStyle = C.muted; ctx.font = '10px ' + FONT;
    ctx.fillText('UMAP-1 →', w - 70, h - 10); ctx.save(); ctx.translate(12, 70); ctx.rotate(-Math.PI / 2); ctx.fillText('UMAP-2 →', 0, 0); ctx.restore();
    const selId = state.selectedCluster, hov = state.hoverCluster;
    state.clusters.forEach(c => {
      if (!visibleCluster(c)) return;
      const col = clsColor(c.cls), dim = selId && selId !== c.id ? .22 : 1;
      if (c.cls === 'unknown') {
        const p = ((now % 2400) / 2400), cx = sx(c.cx, w), cy = sy(c.cy, h);
        const rad = 38 + Math.sin(p * Math.PI * 2) * 5;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(168,85,247,${.34 * dim})`); g.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = dim;
      ctx.fillStyle = col;
      if (c.cls === 'unknown') { ctx.shadowColor = col; ctx.shadowBlur = 8; }
      const r = c.cls === 'unknown' ? 3 : 2.3;
      c.pts.forEach(p => { ctx.beginPath(); ctx.arc(sx(p.x, w), sy(p.y, h), r, 0, 7); ctx.fill(); });
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      const isSel = selId === c.id, isHov = hov === c.id;
      if (isSel || isHov) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        const cx = sx(c.cx, w), cy = sy(c.cy, h);
        ctx.beginPath(); ctx.ellipse(cx, cy, (c.sx * 2.6) * (w - 2 * PAD) + 8, (c.sy * 2.6) * (h - 2 * PAD) + 8, c.rot, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
      const lbl = c.label || c.name;
      ctx.font = (c.cls === 'unknown' ? '600 ' : '500 ') + '10px ' + FONT;
      ctx.fillStyle = c.cls === 'noise' ? 'rgba(148,163,184,' + dim + ')' : (c.cls === 'unknown' ? 'rgba(216,180,254,' + dim + ')' : 'rgba(167,243,208,' + dim + ')');
      const tw = ctx.measureText(lbl).width;
      ctx.fillText(lbl, clamp(sx(c.cx, w) - tw / 2, 4, w - tw - 4), sy(c.cy, h) - (c.sy * (h - 2 * PAD) * 2.2) - 8);
    });
    state.newPoints.forEach(p => {
      const x = sx(p.x, w), y = sy(p.y, h), k = ((now % 1500) / 1500);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y, 5 + k * 14, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      pill(ctx, 'NEW ' + p.id, x + 10, y - 8, '#fff', '600 9px ' + FONT);
    });
  }
  function clusterAt(e) {
    const cv = $('#scatter'), r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 13;
    state.clusters.forEach(c => {
      if (!visibleCluster(c)) return;
      c.pts.forEach(p => { const d = Math.hypot(sx(p.x, sc.w) - mx, sy(p.y, sc.h) - my); if (d < bd) { bd = d; best = c; } });
    });
    return { best, mx, my };
  }
  function bindScatter() {
    const cv = $('#scatter'), wrap = cv.parentElement;
    sc.tip = document.createElement('div'); sc.tip.className = 'map-tip'; wrap.appendChild(sc.tip);
    cv.addEventListener('mousemove', e => {
      const { best, mx, my } = clusterAt(e);
      state.hoverCluster = best ? best.id : null; cv.style.cursor = best ? 'pointer' : 'crosshair';
      if (best) {
        sc.tip.innerHTML = `<b>${esc(best.label || best.name)}</b><br><span class="muted">${{ known: 'Known species', unknown: 'Unknown bio-cluster', noise: 'Environmental artefact' }[best.cls]} · ${best.pts.length} samples</span>`;
        sc.tip.style.left = Math.min(mx + 14, cv.clientWidth - 220) + 'px'; sc.tip.style.top = (my + 14) + 'px'; sc.tip.style.opacity = 1;
      } else sc.tip.style.opacity = 0;
    });
    cv.addEventListener('mouseleave', () => { sc.tip.style.opacity = 0; state.hoverCluster = null; });
    cv.addEventListener('click', e => {
      const { best } = clusterAt(e);
      state.selectedCluster = best ? best.id : null; renderClusterPanel();
    });
    $$('#cluster-filters .chip').forEach(c => c.addEventListener('click', () => {
      state.clusterFilter = c.dataset.c;
      $$('#cluster-filters .chip').forEach(x => x.classList.toggle('active', x === c));
    }));
  }

  function drawSignature(cv, c) {
    const s = setupCanvas(cv); if (!s) return;
    const { ctx, w, h } = s; const col = clsColor(c.cls);
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1712'); g.addColorStop(1, '#06100b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const f0 = c.sig.f0, f1 = c.sig.f1, Y = f => h - 8 - (h - 16) * clamp(f / 8000, 0, 1);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2; ctx.shadowColor = col; ctx.shadowBlur = 8;
    const reps = 3, seg = w / reps;
    for (let i = 0; i < reps; i++) {
      const x0 = i * seg + seg * .15, x1 = i * seg + seg * .85;
      switch (c.sig.pattern) {
        case 'whistle': ctx.beginPath(); for (let t = 0; t <= 1; t += .05) { const x = x0 + (x1 - x0) * t, y = Y(f0 + (f1 - f0) * Math.pow(t, .8)); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); break;
        case 'trill': ctx.beginPath(); for (let t = 0; t <= 1; t += .02) { const x = x0 + (x1 - x0) * t, y = Y((f0 + f1) / 2 + (f1 - f0) / 2 * Math.sin(t * 38)); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); break;
        case 'pulse': for (let k = 0; k < 9; k++) { const x = x0 + (x1 - x0) * k / 8; ctx.fillRect(x, Y(f1), 3, Y(f0) - Y(f1)); } break;
        case 'grunt': for (let k = 1; k <= 5; k++) { const y = Y(f0 * k * 1.1); if (f0 * k > f1 * 1.4) break; ctx.globalAlpha = 1 / Math.sqrt(k); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.globalAlpha = 1; } break;
        case 'sweep': ctx.beginPath(); ctx.moveTo(x0, Y(f0)); ctx.lineTo(x1, Y(f1)); ctx.stroke(); break;
        case 'broad-low': ctx.globalAlpha = .45; ctx.fillRect(x0, Y(f1), x1 - x0, Y(f0) - Y(f1)); ctx.globalAlpha = 1; break;
        case 'broadband': { const r = D.mulberry32(i + 5); ctx.shadowBlur = 0; for (let k = 0; k < 120; k++) ctx.fillRect(x0 + r() * (x1 - x0), Y(f0 + r() * (f1 - f0)), 1.5, 1.5); break; }
        case 'stack': for (let k = 1; k <= 12; k++) { const y = Y(k * 330); ctx.globalAlpha = .9 / Math.pow(k, .4); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); } ctx.globalAlpha = 1; break;
      }
    }
    ctx.shadowBlur = 0; ctx.fillStyle = C.muted; ctx.font = '9px ' + FONT;
    ctx.fillText(`${f0 >= 1000 ? (f0 / 1000).toFixed(1) + 'k' : f0}–${f1 >= 1000 ? (f1 / 1000).toFixed(1) + 'k' : f1} Hz`, 6, 12);
  }
  function drawVisualSig(cv, c) {
    const s = setupCanvas(cv); if (!s) return;
    const { ctx, w, h } = s; const col = clsColor(c.cls), r = D.mulberry32(hashStr(c.id));
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#06100b'; ctx.fillRect(0, 0, w, h);
    const n = 40, bw = (w - 20) / n;
    const hasVis = c.mod[1] > 8;
    for (let i = 0; i < n; i++) {
      const v = hasVis ? .15 + .85 * Math.abs(Math.sin(i * .5 + r() * 2)) * (.4 + .6 * r()) : .04 + .05 * r();
      ctx.fillStyle = col; ctx.globalAlpha = hasVis ? .75 : .3;
      ctx.fillRect(10 + i * bw, h - 8 - v * (h - 22), bw - 2, v * (h - 22));
    }
    ctx.globalAlpha = 1; ctx.fillStyle = C.muted; ctx.font = '9px ' + FONT;
    ctx.fillText(hasVis ? '40-d visual embedding fingerprint' : 'No visual correlate (audio-only phenomenon)', 8, 12);
  }
  const STATUS_TAG = { auto: ['Auto-accepted', C.known], pending: ['Awaiting expert review', C.amber], flagged: ['Flagged for field verification', C.unknown], labeled: ['Labelled by scientist', C.known], reclassified: ['Reclassified as artefact', '#94A3B8'] };
  function renderClusterPanel() {
    const el = $('#cluster-panel'), c = state.clusters.find(x => x.id === state.selectedCluster);
    if (!c) {
      el.innerHTML = `<div class="empty"><div class="empty-icon">✦</div><p>Select a cluster in the embedding space to view its audio / visual signature and label it.</p></div>`;
      return;
    }
    const col = clsColor(c.cls), st = STATUS_TAG[c.status] || STATUS_TAG.auto;
    const typeLbl = { known: 'Known species', unknown: 'Unknown bio-cluster', noise: 'Environmental artefact' }[c.cls];
    el.innerHTML = `
      <div class="sig">
        <div><span class="tag" style="--c:${col}">${typeLbl}</span> <span class="tag" style="--c:${st[1]}">${st[0]}</span></div>
        <div><h3>${esc(c.label || c.name)}</h3><div class="muted small">${c.label ? 'Originally: ' + esc(c.name) : (c.sci ? '<i>' + esc(c.sci) + '</i>' : (c.cls === 'unknown' ? 'Candidate novel taxon — no catalogued match' : 'Non-biological source'))}</div></div>
        <div class="kv">
          <div><b>Samples</b>${c.pts.length}</div>
          <div><b>Novelty</b>${c.novelty}</div>
          <div><b>Nearest known</b>${esc(c.nearest)} <span class="muted">(${c.dist})</span></div>
          <div><b>Cohesion</b>${c.cohesion}</div>
          <div><b>Elevation</b>${c.elev}</div>
          <div><b>Active</b>${c.active}</div>
          <div><b>Audio / image cover</b>${c.mod[0]}% / ${c.mod[1]}%</div>
        </div>
        <div><h4>Audio signature</h4><canvas id="sig-a"></canvas></div>
        <div><h4>Visual signature</h4><canvas id="sig-v"></canvas><div class="muted small" style="margin-top:6px">${esc(c.vis)}</div></div>
        ${c.cls === 'unknown' ? `
          <div class="label-row"><input id="lbl-in" placeholder="Propose a name or working label…" value="${esc(c.label || '')}" /><button class="btn violet" id="lbl-save">Save label</button></div>
          <div class="chips"><button class="btn" id="lbl-flag">⚑ Flag for field verification</button><button class="btn ghost" id="lbl-art">Reclassify as artefact</button></div>`
        : `<div class="chips"><button class="btn ghost" id="lbl-flag">⚑ Flag prototype for review</button></div>`}
      </div>`;
    drawSignature($('#sig-a'), c); drawVisualSig($('#sig-v'), c);
    const save = $('#lbl-save');
    if (save) save.addEventListener('click', () => {
      const v = $('#lbl-in').value.trim();
      if (!v) { toast('Type a label first'); return; }
      c.label = v; c.status = 'labeled'; renderClusterPanel(); toast('Label saved — will seed a new prototype at the next retraining');
    });
    $('#lbl-flag').addEventListener('click', () => {
      c.status = 'flagged'; renderClusterPanel();
      if (!state.queue.some(q => q.go && q.go.cluster === c.id)) state.queue.push({ title: c.label || c.name, meta: 'Flagged from Novelty Explorer · field verification', score: +c.novelty || .7, cls: c.cls === 'noise' ? 'noise' : 'unknown', go: { view: 'clusters', cluster: c.id } });
      toast('Flagged — added to the Priority Investigation Queue');
    });
    const art = $('#lbl-art');
    if (art) art.addEventListener('click', () => { c.cls = 'noise'; c.status = 'reclassified'; renderClusterPanel(); toast('Reclassified as environmental artefact'); });
  }

  /* ------------------------------------------------------------
     ECOLOGICAL TRENDS
  ------------------------------------------------------------ */
  function axes(ctx, pad, w, h, ymax, ystep, fmtY) {
    ctx.font = '10px ' + FONT; ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.fillStyle = C.muted; ctx.lineWidth = 1;
    for (let v = 0; v <= ymax; v += ystep) {
      const y = pad.t + (h - pad.t - pad.b) * (1 - v / ymax);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillText(fmtY ? fmtY(v) : v, 6, y + 3);
    }
  }
  function drawElev() {
    const s = setupCanvas($('#ch-elev')); if (!s) return;
    const { ctx, w, h } = s, T = D.TRENDS.elevation, pad = { l: 34, r: 10, t: 22, b: 40 };
    ctx.clearRect(0, 0, w, h); axes(ctx, pad, w, h, 40, 10);
    const n = T.bands.length, slot = (w - pad.l - pad.r) / n, bw = slot * .52, ph = h - pad.t - pad.b;
    T.bands.forEach((b, i) => {
      const x = pad.l + slot * i + (slot - bw) / 2, kh = T.known[i] / 40 * ph, uh = T.unknown[i] / 40 * ph;
      const g = ctx.createLinearGradient(0, pad.t + ph - kh, 0, pad.t + ph); g.addColorStop(0, C.known); g.addColorStop(1, '#065F46');
      ctx.fillStyle = g; roundRect(ctx, x, pad.t + ph - kh, bw, kh, 3); ctx.fill();
      if (uh > 0) { ctx.fillStyle = C.unknown; ctx.shadowColor = C.unknown; ctx.shadowBlur = 10; roundRect(ctx, x, pad.t + ph - kh - uh, bw, uh, 3); ctx.fill(); ctx.shadowBlur = 0; }
      ctx.fillStyle = C.text; ctx.font = '600 10px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(T.known[i] + (T.unknown[i] ? ' +' + T.unknown[i] : ''), x + bw / 2, pad.t + ph - kh - uh - 5);
      ctx.fillStyle = C.muted; ctx.font = '10px ' + FONT; ctx.fillText(b, x + bw / 2, h - 22); ctx.textAlign = 'left';
    });
    ctx.fillStyle = C.muted; ctx.fillText('Elevation band (m)', w / 2 - 44, h - 6);
    ctx.fillStyle = C.known; ctx.fillRect(w - 190, 6, 8, 8); ctx.fillStyle = C.muted; ctx.fillText('Known species', w - 178, 14);
    ctx.fillStyle = C.unknown; ctx.fillRect(w - 98, 6, 8, 8); ctx.fillStyle = C.muted; ctx.fillText('Unknown clusters', w - 86, 14);
  }
  const hourHover = { h: null };
  function drawTime() {
    const s = setupCanvas($('#ch-time')); if (!s) return;
    const { ctx, w, h } = s, T = D.TRENDS.hourly, pad = { l: 34, r: 12, t: 18, b: 30 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b, X = i => pad.l + pw * i / 23, Y = v => pad.t + ph * (1 - v / 100);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(99,102,241,.06)'; ctx.fillRect(X(0), pad.t, X(5) - X(0), ph); ctx.fillRect(X(19), pad.t, X(23) - X(19), ph);
    axes(ctx, pad, w, h, 100, 25);
    const line = (arr, col) => {
      const g = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
      ctx.beginPath(); arr.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
      ctx.lineTo(X(23), pad.t + ph); ctx.lineTo(X(0), pad.t + ph); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); arr.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    };
    line(T.audio, C.known); line(T.camera, C.amber);
    ctx.fillStyle = C.muted; ctx.font = '10px ' + FONT;
    for (let i = 0; i < 24; i += 3) ctx.fillText(String(i).padStart(2, '0') + ':00', X(i) - 13, h - 12);
    ctx.fillStyle = C.known; ctx.fillRect(w - 190, 4, 8, 8); ctx.fillStyle = C.muted; ctx.fillText('Audio events', w - 178, 12);
    ctx.fillStyle = C.amber; ctx.fillRect(w - 98, 4, 8, 8); ctx.fillStyle = C.muted; ctx.fillText('Camera events', w - 86, 12);
    ctx.fillStyle = 'rgba(165,180,252,.7)'; ctx.fillText('night', X(1), pad.t + 12);
    pill(ctx, 'dawn chorus', X(6) + 6, Y(88) - 4, C.known, '600 9px ' + FONT);
    if (hourHover.h != null) {
      const i = hourHover.h;
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(i), pad.t); ctx.lineTo(X(i), pad.t + ph); ctx.stroke(); ctx.setLineDash([]);
      [[T.audio[i], C.known], [T.camera[i], C.amber]].forEach(([v, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(i), Y(v), 4, 0, 7); ctx.fill(); });
      const txt = `${String(i).padStart(2, '0')}:00 · audio ${T.audio[i]} · camera ${T.camera[i]}`;
      ctx.font = '600 10px ' + FONT; const tw = ctx.measureText(txt).width + 12, tx = clamp(X(i) - tw / 2, pad.l, w - tw - 4);
      pill(ctx, txt, tx, pad.t + 20, '#E6F1EC');
    }
  }
  function drawHum() {
    const s = setupCanvas($('#ch-hum')); if (!s) return;
    const { ctx, w, h } = s, P = D.TRENDS.humidity, pad = { l: 34, r: 12, t: 16, b: 34 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b, X = v => pad.l + pw * (v - 50) / 50, Y = v => pad.t + ph * (1 - v / 40);
    ctx.clearRect(0, 0, w, h); axes(ctx, pad, w, h, 40, 10);
    ctx.fillStyle = C.muted; ctx.font = '10px ' + FONT;
    for (let v = 50; v <= 100; v += 10) ctx.fillText(v + '%', X(v) - (v === 100 ? 22 : 10), h - 16);
    ctx.fillText('Relative humidity', w / 2 - 36, h - 3);
    P.forEach(p => {
      const col = p.amph ? C.unknown : C.known; ctx.fillStyle = col + 'CC'; ctx.shadowColor = col; ctx.shadowBlur = p.amph ? 8 : 3;
      ctx.beginPath(); ctx.arc(X(p.h), Y(p.rich), 4, 0, 7); ctx.fill();
    });
    ctx.shadowBlur = 0;
    const n = P.length, mx = P.reduce((a, p) => a + p.h, 0) / n, my = P.reduce((a, p) => a + p.rich, 0) / n;
    let sxy = 0, sxx = 0, syy = 0; P.forEach(p => { sxy += (p.h - mx) * (p.rich - my); sxx += (p.h - mx) ** 2; syy += (p.rich - my) ** 2; });
    const b = sxy / sxx, a = my - b * mx, r2 = (sxy * sxy) / (sxx * syy);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(X(55), Y(a + b * 55)); ctx.lineTo(X(100), Y(a + b * 100)); ctx.stroke(); ctx.setLineDash([]);
    pill(ctx, `trend r² = ${r2.toFixed(2)}`, pad.l + 8, pad.t + 4, C.amber);
    ctx.fillStyle = C.unknown; ctx.fillRect(w - 190, 4, 8, 8); ctx.fillStyle = C.muted; ctx.fillText('Amphibian-rich nights', w - 178, 12);
  }
  function renderPlaus() {
    $('#plaus').innerHTML = D.TRENDS.plausibility.map(p => {
      const col = p.score < .5 ? '#F43F5E' : clsColor(p.cls);
      return `<div class="plaus-row"><div class="nm" title="${esc(p.name)}">${esc(p.name)}</div><div class="bar"><b data-w="${p.score * 100}" style="width:0;background:${col}"></b></div><div class="sc" style="color:${col}">${p.score.toFixed(2)}</div></div>`;
    }).join('') + `<div class="muted small" style="margin-top:8px">Scores below 0.50 (red) mean the label is ecologically implausible at that elevation / habitat — such detections are down-ranked and sent for review instead of entering species counts.</div>`;
    setTimeout(() => $$('#plaus .bar b').forEach(b => b.style.width = b.dataset.w + '%'), 40);
  }
  function renderTrends() { drawElev(); drawTime(); drawHum(); renderPlaus(); }
  function bindTrends() {
    const cv = $('#ch-time');
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect(), pad = { l: 34, r: 12 }, pw = r.width - pad.l - pad.r;
      hourHover.h = clamp(Math.round((e.clientX - r.left - pad.l) / pw * 23), 0, 23); drawTime();
    });
    cv.addEventListener('mouseleave', () => { hourHover.h = null; drawTime(); });
  }

  /* ------------------------------------------------------------
     LIVE INFERENCE PIPELINE (simulated)
  ------------------------------------------------------------ */
  function makeSample() {
    const r = Math.random();
    const kind = r < .36 ? 'known' : r < .66 ? 'unknown' : r < .84 ? 'ambiguous' : 'noise';
    const key = kind === 'known' ? pick(['thrush', 'tahr', 'macaque']) : kind === 'unknown' ? 'frog' : kind === 'ambiguous' ? 'canopy' : 'noise';
    const t = JSON.parse(JSON.stringify(D.OBSERVATIONS[key]));
    state.simCount++;
    t.id = 'OBS-' + String(430 + state.simCount).padStart(4, '0'); t.key = 'sim' + state.simCount; t.simulated = true; t.baseKey = key;
    const node = pick(D.NODES);
    t.site = node.id + ' ' + node.name; t.elev = node.elev + Math.round((Math.random() - .5) * 60);
    t.hum = clamp(node.hum + Math.round((Math.random() - .5) * 8), 50, 99); t.time = nowStr();
    ['audio', 'image'].forEach(m => {
      t[m].conf = clamp(t[m].conf + (Math.random() - .5) * .08, .02, .99);
      t[m].nov = clamp(t[m].nov + (Math.random() - .5) * .08, .02, .99);
    });
    if (kind === 'unknown') {
      const num = 11 + state.simCount, shift = .7 + Math.random() * .8;
      t.species = 'Unidentified Signal #' + String(num).padStart(2, '0'); t.title = t.species + ' (new sample)'; t.sci = 'Candidate novel taxon';
      const pat = pick(['pulse', 'trill', 'sweep']);
      t.events = t.events.filter(e => e.cls === 'unknown');
      t.events.forEach(e => { e.f0 = Math.round(e.f0 * shift); e.f1 = Math.min(7800, Math.round(e.f1 * shift)); e.label = t.species; e.pattern = pat; });
      t.audio.nov = .72 + Math.random() * .2; t.image.nov = .6 + Math.random() * .2;
      t.reasons = [
        { m: 'audio', tone: 'nov', t: `Call structure lies ${t.audio.nov.toFixed(2)} from the nearest known prototype in the self-supervised embedding space.` },
        { m: 'audio', tone: 'ok', t: 'The signal survives wind / rain separation, so it is a real acoustic source and not an artefact.' },
        { m: 'image', tone: 'nov', t: 'Visual embedding also falls outside all known clusters (or no clear subject is visible).' },
        { m: 'meta', tone: 'ok', t: `Habitat at ${fmt(t.elev)} m and ${t.hum}% RH is plausible for a living organism.` }
      ];
    } else if (kind === 'known') { t.title = t.species + ' — new sample'; }
    else if (kind === 'noise') { t.title = 'Rain / wind interference — new sample'; }
    else { t.title = 'Unresolved canopy call — new sample'; }
    return t;
  }
  const NEAR = { thrush: 'k1', tahr: 'k5', macaque: 'k3', frog: null, canopy: 'u2', noise: 'n1' };
  function placePoint(t, a) {
    let cid = a.verdict === 'known' ? NEAR[t.baseKey] || 'k1' : a.verdict === 'noise' ? 'n1' : a.verdict === 'ambiguous' ? 'u2' : pick(['u1', 'u2', 'u3', 'u4']);
    const c = state.clusters.find(x => x.id === cid);
    const spread = a.verdict === 'unknown' ? .07 : a.verdict === 'ambiguous' ? .09 : .02;
    const x = clamp(c.cx + (Math.random() - .5) * spread * 2, .02, .98), y = clamp(c.cy + (Math.random() - .5) * spread * 2, .02, .98);
    state.newPoints.push({ x, y, id: t.id.replace('OBS-', '#') });
  }

  async function simulate() {
    const modal = $('#pipeline-modal');
    if (!modal.hidden) return;
    const token = ++state.pipeToken;
    const t = makeSample(), a = analyze(t, 'full');
    modal.hidden = false; $('#pipe-result').hidden = true; $('#pipe-log').innerHTML = '';
    $('#pipe-file').textContent = `${t.id}.wav + trap_frame_${t.id.slice(-4)}.jpg · ${t.site}`;
    const steps = [['Preprocessing', '◐'], ['Noise Separation', '≋'], ['Multimodal Fusion', '⛓'], ['Open-Set Novelty Check', '✦']];
    $('#pipe').innerHTML = steps.map((s, i) => `<div class="step" id="st-${i}"><i>${s[1]}</i>${s[0]}</div>`).join('');
    const db = (4 + Math.random() * 9).toFixed(1);
    const logs = [
      ['Resampling audio to 22.05 kHz · 128-band mel spectrogram', 'Camera frame normalised (IR → RGB), exposure corrected', `Metadata attached: ${t.site}, ${fmt(t.elev)} m, ${t.hum}% RH`],
      [`Noise floor: wind ${pct(t.noise.wind)} · rain ${pct(t.noise.rain)} · machinery ${pct(t.noise.chainsaw)}`, `Source separation isolated ${t.events.length} candidate vocalisation(s)`, `SNR improved by +${db} dB`],
      ['Audio embedding (self-supervised, 256-d) ✓', 'Vision embedding (occlusion-aware) ✓', `Quality-aware fusion → audio ${pct(a.w.a)} · vision ${pct(a.w.i)} · prior ${pct(a.w.m)}`],
      [`Distance to nearest prototype: ${a.nov.toFixed(2)}`, `Open-set threshold 0.60 · fused confidence ${a.fused.toFixed(2)}`, `Decision → ${VERDICT[a.verdict].label.toUpperCase()}`]
    ];
    for (let i = 0; i < steps.length; i++) {
      $('#st-' + i).className = 'step run';
      for (const line of logs[i]) {
        await sleep(420); if (token !== state.pipeToken) return;
        const d = document.createElement('div'); d.textContent = '› ' + line; const lg = $('#pipe-log'); lg.appendChild(d); lg.scrollTop = lg.scrollHeight;
      }
      await sleep(260); if (token !== state.pipeToken) return;
      $('#st-' + i).className = 'step done';
    }
    // commit sample
    state.obsList[t.key] = t; state.obsOrder.unshift(t.key);
    state.kpi.signals += 1; state.kpi.noise = +(state.kpi.noise + (a.verdict === 'noise' ? .1 : -.02)).toFixed(1);
    placePoint(t, a);
    if (a.verdict !== 'known') {
      state.queue.push({ title: t.species === 'Rain/Wind Interference' ? 'Rain / wind interference' : t.species, meta: `New sample · ${t.site} · ${nowStr().split(' · ')[1]}`, score: +Math.min(.99, a.verdict === 'noise' ? .5 : a.score).toFixed(2), cls: a.verdict === 'noise' ? 'noise' : a.verdict === 'unknown' ? 'unknown' : 'amber', go: { view: 'lab', obs: t.key } });
    }
    const V = VERDICT[a.verdict], res = $('#pipe-result');
    res.style.setProperty('--c', V.color); res.hidden = false;
    res.innerHTML = `<h4>${V.label} · ${a.verdict === 'unknown' ? 'novelty ' + a.nov.toFixed(2) : pct(a.score)}</h4>
      <div class="small muted">${esc(t.species)} · ${esc(t.sci)}</div>
      <div style="margin-top:8px;font-size:13px">${a.verdict === 'known' ? 'Accepted into the species log.' : a.verdict === 'unknown' ? 'Not noise and not a known species — added to the Priority Investigation Queue and plotted in the embedding space.' : a.verdict === 'ambiguous' ? 'Confidence too low to decide — routed to an expert.' : 'Classified as environmental interference and excluded from species counts.'}</div>
      <div class="chips"><button class="btn primary" id="pipe-open">Open in Analysis Lab →</button><button class="btn ghost" id="pipe-done">Done</button></div>`;
    $('#pipe-open').addEventListener('click', () => { closeModal(); state.obs = t.key; go('lab'); });
    $('#pipe-done').addEventListener('click', () => { closeModal(); if (state.view === 'overview') { renderKPIs(); renderQueue(); } });
  }
  function closeModal() { state.pipeToken++; $('#pipeline-modal').hidden = true; }

  /* ------------------------------------------------------------
     SCIENTIFIC REPORT EXPORT
  ------------------------------------------------------------ */
  function buildReport() {
    const k = state.kpi, date = new Date().toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' });
    const obsRows = state.obsOrder.map(key => {
      const o = state.obsList[key], a = analyze(o, 'full');
      return `<tr><td>${esc(o.id)}</td><td>${esc(o.title)}<br><small>${esc(o.site)} · ${fmt(o.elev)} m · ${esc(o.time)}</small></td><td><span class="v ${a.verdict}">${esc(VERDICT[a.verdict].label)}</span></td><td>${a.verdict === 'unknown' ? 'novelty ' + a.nov.toFixed(2) : pct(a.score)}</td><td><ul>${o.reasons.map(r => `<li><b>${esc(r.m)}:</b> ${esc(r.t)}</li>`).join('')}</ul></td></tr>`;
    }).join('');
    const clRows = state.clusters.map(c => `<tr><td>${esc(c.label || c.name)}</td><td>${esc(c.cls)}</td><td>${c.pts.length}</td><td>${c.novelty}</td><td>${esc(c.nearest)} (${c.dist})</td><td>${esc((STATUS_TAG[c.status] || STATUS_TAG.auto)[0])}</td></tr>`).join('');
    const qRows = state.queue.slice().sort((a, b) => b.score - a.score).map((q, i) => `<tr><td>${i + 1}</td><td>${esc(q.title)}</td><td>${esc(q.meta)}</td><td>${q.score.toFixed(2)}</td></tr>`).join('');
    const T = D.TRENDS.elevation, elRows = T.bands.map((b, i) => `<tr><td>${b} m</td><td>${T.known[i]}</td><td>${T.unknown[i]}</td></tr>`).join('');
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>CanopyAI Scientific Report</title>
<style>
body{font-family:Inter,system-ui,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#142019;line-height:1.5}
h1{margin:0;color:#065F46}h2{margin-top:32px;border-bottom:2px solid #10B981;padding-bottom:4px;color:#064E3B}
.meta{color:#5B6F65;font-size:13px}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}
.k{border:1px solid #CFE8DC;border-radius:10px;padding:12px;background:#F2FBF7}.k b{font-size:24px;display:block;color:#047857}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #D7E6DE;padding:6px 8px;text-align:left;vertical-align:top}th{background:#E8F6EF}
small{color:#5B6F65}ul{margin:0;padding-left:16px}.v{padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;color:#fff}
.v.known{background:#10B981}.v.unknown{background:#A855F7}.v.ambiguous{background:#F59E0B}.v.noise{background:#64748B}
.note{background:#FFF8E6;border:1px solid #F5D58A;padding:10px 12px;border-radius:8px;font-size:12.5px}
</style></head><body>
<h1>CanopyAI — Biodiversity Intelligence Report</h1>
<div class="meta">OOTY HACKS 2026 · Mission 02 “Beyond the Canopy” · Generated ${esc(date)}</div>
<div class="note" style="margin-top:14px"><b>Prototype notice.</b> All sensor data, detections and model outputs in this report are simulated for demonstration.</div>
<div class="kpis"><div class="k"><b>${fmt(k.signals)}</b>Signals analysed</div><div class="k"><b>${k.known}</b>Known species identified</div><div class="k"><b>${novelCount()}</b>Novel clusters flagged</div><div class="k"><b>${k.noise.toFixed(1)}%</b>Noise filtered</div></div>
<h2>1. Method summary</h2>
<p>Raw audio and camera-trap frames are preprocessed, then noise (wind, rain, machinery) is separated from biological sound. Self-supervised audio and vision encoders produce embeddings; a quality-aware fusion layer combines them with an ecological metadata prior (elevation, humidity, time of day) so a missing or degraded modality lowers its weight instead of breaking the decision. An open-set check compares each embedding with known-species prototypes: distant, noise-free signals are flagged as <i>unknown</i> rather than forced into a known class. Every decision carries an explanation.</p>
<h2>2. Observations</h2>
<table><tr><th>ID</th><th>Observation</th><th>Verdict</th><th>Score</th><th>Explanation (XAI)</th></tr>${obsRows}</table>
<h2>3. Embedding clusters</h2>
<table><tr><th>Cluster</th><th>Class</th><th>Samples</th><th>Novelty</th><th>Nearest known (distance)</th><th>Status</th></tr>${clRows}</table>
<h2>4. Priority investigation queue</h2>
<table><tr><th>#</th><th>Item</th><th>Context</th><th>Score</th></tr>${qRows}</table>
<h2>5. Distribution by elevation</h2>
<table><tr><th>Band</th><th>Known species</th><th>Unknown clusters</th></tr>${elRows}</table>
<h2>6. Limitations</h2>
<ul><li>Unknown clusters are hypotheses: they require field verification and expert taxonomic review.</li><li>Elevation / habitat plausibility is a prior, not proof.</li><li>Novelty thresholds should be recalibrated on real deployment data.</li></ul>
<p class="meta">Tip: use your browser's Print → Save as PDF to produce a PDF copy.</p>
</body></html>`;
  }
  function exportReport() {
    const blob = new Blob([buildReport()], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'CanopyAI_Scientific_Report_' + new Date().toISOString().slice(0, 10) + '.html';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast('Scientific report exported (open it and Print → Save as PDF if needed)');
  }

  /* ------------------------------------------------------------
     Boot
  ------------------------------------------------------------ */
  function init() {
    $$('.nav-item').forEach(n => n.addEventListener('click', () => go(n.dataset.view)));
    $('#burger').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
    $('#btn-simulate').addEventListener('click', simulate);
    $('#btn-export').addEventListener('click', exportReport);
    $('#pipe-close').addEventListener('click', closeModal);
    $('#pipeline-modal').addEventListener('click', e => { if (e.target.id === 'pipeline-modal') closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
    bindMap(); bindLab(); bindScatter(); bindTrends();
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (state.view === 'lab') { drawSpectro(); drawCam(); } else if (state.view === 'clusters') renderClusterPanel(); else if (state.view === 'trends') renderTrends(); }, 120); });
    go('overview');
  }
  window.CanopyApp = {
    open(view, opts) {
      opts = opts || {};
      if (opts.obs && state.obsList[opts.obs]) state.obs = opts.obs;
      if (opts.cluster) state.selectedCluster = opts.cluster;
      if (opts.mode) state.mode = opts.mode;
      go(view || 'overview');
      if (opts.simulate) setTimeout(() => simulate(), 120);
    },
    pause() { stopPlay(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
