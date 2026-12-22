/* ============================================================
   CanopyAI — Cinematic Visual Enhancement Engine v2 (Visual-Only)
   WebGL Aurora God-Rays + Bio-Neural Firefly Constellations +
   Cursor Sparkle Wake + Click Shockwave + Holographic Orb Rings.
   Zero build step. Never alters content, data, APIs, or logic.
   ============================================================ */
(function () {
  'use strict';

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const isMobile = window.innerWidth < 768;

  /* ------------------------------------------------------------
     1. Atmospheric DOM Layers (pointer-events: none)
  ------------------------------------------------------------ */
  const progressBar = document.createElement('div');
  progressBar.className = 'cin-scroll-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  const aurora = document.createElement('div');
  aurora.className = 'cin-aurora-layer';
  aurora.setAttribute('aria-hidden', 'true');
  aurora.innerHTML = '<div class="cin-orb cin-orb-1"></div><div class="cin-orb cin-orb-2"></div><div class="cin-orb cin-orb-3"></div>';
  document.body.insertBefore(aurora, document.body.firstChild);

  const ribbon = document.createElement('div');
  ribbon.className = 'cin-ribbon';
  ribbon.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(ribbon, document.body.firstChild);

  const cursorGlow = document.createElement('div');
  cursorGlow.className = 'cin-cursor-glow';
  cursorGlow.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cursorGlow);

  /* Scroll progress bar + hero depth parallax */
  const heroBg = document.querySelector('.hero-bg');
  let scrollTicking = false;
  function updateScrollEffects() {
    scrollTicking = false;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, window.scrollY / docH));
    progressBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';

    if (heroBg && !prefersReduced && document.body.classList.contains('mode-site') && window.scrollY < window.innerHeight * 1.4) {
      const y = window.scrollY * 0.16;
      heroBg.style.backgroundPosition = 'center calc(50% + ' + y.toFixed(1) + 'px)';
    }
  }
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollEffects);
    }
  }, { passive: true });
  updateScrollEffects();

  /* ------------------------------------------------------------
     2. HUD Corners (Map), Field-Station Corners, Audio Bars & Orb Halos
  ------------------------------------------------------------ */
  const addCorners = (el) => {
    if (!el) return;
    ['tl', 'tr', 'bl', 'br'].forEach(pos => {
      const corner = document.createElement('span');
      corner.className = 'cin-hud-corner ' + pos;
      corner.setAttribute('aria-hidden', 'true');
      el.appendChild(corner);
    });
  };
  addCorners(document.querySelector('.map-wrap'));
  addCorners(document.querySelector('.media-frame'));
  addCorners(document.querySelector('.cam-wrap'));

  /* Triple-layer holographic dashed halo around Fusion Core Rings */
  document.querySelectorAll('.core-ring').forEach(ring => {
    const halo = document.createElement('span');
    halo.className = 'cin-core-halo';
    halo.setAttribute('aria-hidden', 'true');
    ring.appendChild(halo);
  });

  const specWrap = document.querySelector('.spec-wrap');
  if (specWrap) {
    const bars = document.createElement('div');
    bars.className = 'cin-audio-bars';
    bars.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 32; i++) {
      const s = document.createElement('span');
      s.style.setProperty('--bi', String(i % 10));
      bars.appendChild(s);
    }
    specWrap.appendChild(bars);

    const playBtn = document.getElementById('play-btn');
    if (playBtn) {
      const syncPlayVisual = () => {
        const txt = (playBtn.textContent || '').toLowerCase();
        const isPlaying = txt.includes('pause') || txt.includes('stop') || txt.includes('❚') || txt.includes('■');
        specWrap.classList.toggle('cin-audio-playing', isPlaying);
      };
      const mo = new MutationObserver(syncPlayVisual);
      mo.observe(playBtn, { childList: true, characterData: true, subtree: true });
      playBtn.addEventListener('click', () => setTimeout(syncPlayVisual, 40));
    }
  }

  /* ------------------------------------------------------------
     3. Touch / Click Ripple + Global Luminous Shockwave Ring
  ------------------------------------------------------------ */
  document.addEventListener('pointerdown', (e) => {
    if (prefersReduced) return;

    // Global subtle shockwave ring
    const sw = document.createElement('div');
    sw.className = 'cin-shockwave';
    sw.style.left = e.clientX + 'px';
    sw.style.top = e.clientY + 'px';
    document.body.appendChild(sw);
    setTimeout(() => sw.remove(), 750);

    // Button / interactive item inner ripple
    const target = e.target.closest('.btn, .chip, .nav-item, .hs-item, .q-item');
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'cin-ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
    target.appendChild(ripple);
    setTimeout(() => ripple.remove(), 700);
  }, { passive: true });

  if (prefersReduced) return;

  /* ------------------------------------------------------------
     4. Smooth Cursor Light, 3D Card Tilt & Magnetic CTAs
  ------------------------------------------------------------ */
  let pointerX = -999, pointerY = -999;
  const trail = [];

  if (!isCoarse) {
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.3;
    let curX = targetX, curY = targetY;
    let cursorRaf = 0;

    function tickCursor() {
      curX += (targetX - curX) * 0.12;
      curY += (targetY - curY) * 0.12;
      document.documentElement.style.setProperty('--cin-mx', curX.toFixed(1) + 'px');
      document.documentElement.style.setProperty('--cin-my', curY.toFixed(1) + 'px');
      if (Math.abs(targetX - curX) > 0.4 || Math.abs(targetY - curY) > 0.4) {
        cursorRaf = requestAnimationFrame(tickCursor);
      } else {
        cursorRaf = 0;
      }
    }

    window.addEventListener('pointermove', (e) => {
      targetX = pointerX = e.clientX;
      targetY = pointerY = e.clientY;
      if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);
      if (trail.length < 18 && Math.random() > 0.35) {
        trail.push({
          x: e.clientX,
          y: e.clientY,
          vx: (Math.random() - 0.5) * 0.8,
          vy: -0.4 - Math.random() * 0.7,
          life: 1,
          r: 1.5 + Math.random() * 2.2,
          violet: Math.random() > 0.58
        });
      }
    }, { passive: true });

    const cardSelector = '.hero-panel, .stat-card, .pillar, .p-card, .disc-card, .kpi, .sandbox-card, .team-card';
    function bindCardTilt(el) {
      if (el.dataset.cinBound === '1') return;
      el.dataset.cinBound = '1';
      el.classList.add('cin-tilt-card');
      const maxTilt = el.classList.contains('sandbox-card') ? 2.0 : (el.classList.contains('hero-panel') ? 3.8 : 5.0);

      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * maxTilt * 2;
        const ry = (px - 0.5) * maxTilt * 2;
        el.style.setProperty('--cx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--cy', (py * 100).toFixed(1) + '%');
        el.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    }
    document.querySelectorAll(cardSelector).forEach(bindCardTilt);

    const kpiContainer = document.getElementById('kpis');
    if (kpiContainer) {
      new MutationObserver(() => kpiContainer.querySelectorAll('.kpi').forEach(bindCardTilt)).observe(kpiContainer, { childList: true });
    }

    document.querySelectorAll('.btn.lg.primary, .btn.lg.ghost').forEach(btn => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.2;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 3).toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------
     5. Bio-Neural Firefly Constellation + Spore Wake + Silhouettes
  ------------------------------------------------------------ */
  const bgCanvas = document.createElement('canvas');
  bgCanvas.className = 'cin-bg-canvas';
  bgCanvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(bgCanvas, document.body.firstChild);

  const bctx = bgCanvas.getContext('2d');
  let bw = 0, bh = 0;
  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    bw = window.innerWidth;
    bh = window.innerHeight;
    bgCanvas.width = Math.round(bw * dpr);
    bgCanvas.height = Math.round(bh * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeBg();
  window.addEventListener('resize', resizeBg, { passive: true });

  const fireflyCount = isMobile ? 28 : 64;
  const fireflies = Array.from({ length: fireflyCount }, (_, i) => {
    const palette = i % 5 === 0 ? [192, 132, 252] : (i % 3 === 0 ? [56, 189, 248] : [52, 211, 153]);
    return {
      x: Math.random() * bw,
      y: Math.random() * bh,
      r: 1.2 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.34,
      vy: -0.1 - Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.6,
      col: palette
    };
  });

  const birds = Array.from({ length: isMobile ? 2 : 5 }, (_, i) => ({
    x: -90 - i * 210,
    y: 80 + i * 48,
    speed: 0.32 + Math.random() * 0.26,
    scale: 0.65 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2
  }));

  let pageHidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
    if (!pageHidden) requestAnimationFrame(drawAmbient);
  });

  function drawBird(ctx, x, y, s, flap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.24)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, flap * 6.5);
    ctx.quadraticCurveTo(-6, -4.5 + flap * 3, 0, 0);
    ctx.quadraticCurveTo(6, -4.5 + flap * 3, 15, flap * 6.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawAmbient(now) {
    if (pageHidden) return;
    bctx.clearRect(0, 0, bw, bh);
    const t = now * 0.001;
    const isSite = document.body.classList.contains('mode-site');
    const linkDist = isMobile ? 90 : 128;

    // Update positions
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      f.x += f.vx + Math.sin(t * 0.7 + f.phase) * 0.22;
      f.y += f.vy;

      // Subtle cursor repulsion/swirl for tactile magic
      if (!isCoarse && pointerX > 0) {
        const dx = f.x - pointerX;
        const dy = f.y - pointerY;
        const d2 = dx * dx + dy * dy;
        if (d2 < 19000 && d2 > 40) {
          const push = (1 - d2 / 19000) * 0.45;
          f.x += (dx / Math.sqrt(d2)) * push;
          f.y += (dy / Math.sqrt(d2)) * push;
        }
      }

      if (f.y < -14) { f.y = bh + 14; f.x = Math.random() * bw; }
      if (f.x < -14) f.x = bw + 14;
      if (f.x > bw + 14) f.x = -14;
    }

    // Ultra-subtle bio-neural constellation filaments between close fireflies
    if (isSite) {
      bctx.lineWidth = 0.85;
      for (let i = 0; i < fireflies.length; i++) {
        const a = fireflies[i];
        for (let j = i + 1; j < fireflies.length; j++) {
          const b = fireflies[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < linkDist) {
            const alpha = (1 - d / linkDist) * 0.16;
            bctx.strokeStyle = `rgba(110, 231, 183, ${alpha.toFixed(3)})`;
            bctx.beginPath();
            bctx.moveTo(a.x, a.y);
            bctx.lineTo(b.x, b.y);
            bctx.stroke();
          }
        }
      }
    }

    // Draw glowing fireflies
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * f.speed + f.phase));
      const alpha = pulse * (isSite ? 0.84 : 0.44);
      const [r, g, b] = f.col;

      const glow = bctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 8);
      glow.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.95).toFixed(3)})`);
      glow.addColorStop(0.32, `rgba(${r},${g},${b},${(alpha * 0.34).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      bctx.fillStyle = glow;
      bctx.beginPath();
      bctx.arc(f.x, f.y, f.r * 8, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = `rgba(240, 255, 248, ${(alpha * 0.98).toFixed(3)})`;
      bctx.beginPath();
      bctx.arc(f.x, f.y, f.r * 0.78, 0, Math.PI * 2);
      bctx.fill();
    }

    // Cursor sparkle wake trail
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.032;
      if (p.life <= 0) { trail.splice(i, 1); continue; }
      const col = p.violet ? '192,132,252' : '110,231,183';
      bctx.fillStyle = `rgba(${col},${(p.life * 0.72).toFixed(3)})`;
      bctx.beginPath();
      bctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      bctx.fill();
    }

    // Distant canopy silhouettes near hero top
    if (isSite && window.scrollY < window.innerHeight) {
      for (let i = 0; i < birds.length; i++) {
        const bd = birds[i];
        bd.x += bd.speed;
        if (bd.x > bw + 90) {
          bd.x = -90 - Math.random() * 180;
          bd.y = 65 + Math.random() * (bh * 0.36);
        }
        const by = bd.y + Math.sin(t * 0.95 + bd.phase) * 11 - window.scrollY * 0.14;
        drawBird(bctx, bd.x, by, bd.scale, Math.sin(t * 4.0 + bd.phase));
      }
    }

    requestAnimationFrame(drawAmbient);
  }
  requestAnimationFrame(drawAmbient);

  /* ------------------------------------------------------------
     6. Dramatic WebGL Aurora Ribbons + Forest Fog Shader (Hero)
  ------------------------------------------------------------ */
  const hero = document.querySelector('.hero');
  if (hero && !isMobile) {
    try {
      const glCv = document.createElement('canvas');
      glCv.className = 'cin-hero-shader';
      glCv.setAttribute('aria-hidden', 'true');
      const gl = glCv.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
      if (gl) {
        const vsSrc = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;
        const fsSrc = `
          precision mediump float;
          uniform vec2 u_res;
          uniform float u_time;
          uniform vec2 u_mouse;

          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
          }
          float fbm(vec2 p) {
            float v = 0.0, a = 0.5;
            for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
            return v;
          }
          void main() {
            vec2 uv = gl_FragCoord.xy / u_res.xy;
            vec2 p = uv * vec2(u_res.x / max(u_res.y, 1.0), 1.0);
            float t = u_time * 0.16;
            vec2 m = (u_mouse - 0.5) * 0.28;

            float n1 = fbm(p * 2.1 + vec2(t, -t * 0.45) + m);
            float n2 = fbm(p * 3.4 - vec2(t * 0.8, t * 0.4) - m);
            float wave = smoothstep(0.28, 0.86, n1 * 0.62 + n2 * 0.58);

            // Flowing emerald-violet aurora curtain
            float curtain = exp(-pow((uv.y - (0.64 + sin(uv.x * 3.8 + t * 2.2) * 0.12 + (n1 - 0.5) * 0.18)) * 4.2, 2.0));
            // Diagonal canopy light shafts
            float ray = pow(max(0.0, sin(uv.x * 6.5 + uv.y * 1.8 - t * 2.6 + n1 * 2.4)), 5.0);
            float vfade = smoothstep(0.0, 0.3, uv.y) * smoothstep(1.0, 0.15, uv.y);

            vec3 emerald = vec3(0.06, 0.85, 0.58);
            vec3 cyan = vec3(0.22, 0.76, 0.96);
            vec3 violet = vec3(0.68, 0.34, 0.98);

            vec3 col = mix(emerald, cyan, smoothstep(0.15, 0.75, uv.x));
            col = mix(col, violet, smoothstep(0.45, 0.95, uv.x + (1.0 - uv.y) * 0.32) * 0.72);

            float alpha = clamp(wave * 0.24 + curtain * 0.32 + ray * 0.18 * vfade, 0.0, 0.72);
            gl_FragColor = vec4(col * alpha, alpha);
          }
        `;
        const compile = (type, src) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
        };
        const vs = compile(gl.VERTEX_SHADER, vsSrc);
        const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
        if (vs && fs) {
          const prog = gl.createProgram();
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.useProgram(prog);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(prog, 'a_pos');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

            const uRes = gl.getUniformLocation(prog, 'u_res');
            const uTime = gl.getUniformLocation(prog, 'u_time');
            const uMouse = gl.getUniformLocation(prog, 'u_mouse');
            let mx = 0.5, my = 0.5;

            const sizeGl = () => {
              const w = Math.max(1, Math.floor(hero.clientWidth * 0.5));
              const h = Math.max(1, Math.floor(hero.clientHeight * 0.5));
              glCv.width = w;
              glCv.height = h;
              gl.viewport(0, 0, w, h);
            };
            sizeGl();
            window.addEventListener('resize', sizeGl, { passive: true });
            window.addEventListener('pointermove', (e) => {
              mx = e.clientX / Math.max(1, window.innerWidth);
              my = 1.0 - e.clientY / Math.max(1, window.innerHeight);
            }, { passive: true });

            hero.insertBefore(glCv, hero.firstChild.nextSibling);

            const drawShader = (now) => {
              if (!pageHidden && document.body.classList.contains('mode-site') && window.scrollY < hero.offsetHeight + 120) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.uniform2f(uRes, glCv.width, glCv.height);
                gl.uniform1f(uTime, now * 0.001);
                gl.uniform2f(uMouse, mx, my);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              }
              requestAnimationFrame(drawShader);
            };
            requestAnimationFrame(drawShader);
          }
        }
      }
    } catch (_) {}
  }
})();
