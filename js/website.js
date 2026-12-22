/* ============================================================
   CanopyAI — Public Showcase Website Interactions
   Seamlessly connects the landing website with the live app
   ============================================================ */
(function () {
  'use strict';

  const nav = document.getElementById('site-nav');
  const burger = document.getElementById('site-burger');
  const mobileMenu = document.getElementById('mobile-menu');

  function setMode(mode) {
    const isApp = mode === 'app';
    document.body.classList.toggle('mode-app', isApp);
    document.body.classList.toggle('mode-site', !isApp);
    if (mobileMenu) mobileMenu.classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function launchApp(view, opts) {
    setMode('app');
    if (window.CanopyApp && typeof window.CanopyApp.open === 'function') {
      window.CanopyApp.open(view || 'overview', opts || {});
    }
  }

  function goHome() {
    setMode('site');
    if (window.CanopyApp && typeof window.CanopyApp.pause === 'function') {
      window.CanopyApp.pause();
    }
  }

  /* Bind all [data-launch] buttons/links */
  document.querySelectorAll('[data-launch]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      const view = el.dataset.launch || 'overview';
      const opts = {};
      if (el.dataset.obs) opts.obs = el.dataset.obs;
      if (el.dataset.cluster) opts.cluster = el.dataset.cluster;
      if (el.dataset.simulate === 'true') opts.simulate = true;
      launchApp(view, opts);
    });
  });

  const backBtn = document.getElementById('btn-back-home');
  if (backBtn) backBtn.addEventListener('click', goHome);

  /* Sticky nav glass effect */
  function onScroll() {
    if (!nav) return;
    nav.classList.toggle('scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile menu toggle */
  if (burger && mobileMenu) {
    burger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
    mobileMenu.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => mobileMenu.classList.remove('open'));
    });
  }

  /* Scroll reveal animation */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('in'));
  }

  /* Animated hero / stats counters */
  const statEls = document.querySelectorAll('[data-count]');
  function animateCount(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const dur = 1100;
    const start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const val = target * ease;
      el.textContent = (decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString('en-IN')) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window && statEls.length) {
    const sio = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          animateCount(en.target);
          sio.unobserve(en.target);
        }
      });
    }, { threshold: 0.35 });
    statEls.forEach(el => sio.observe(el));
  }

  /* Live animated hero bioacoustic waveform */
  const waveCv = document.getElementById('hero-wave');
  if (waveCv) {
    const ctx = waveCv.getContext('2d');
    function drawWave(t) {
      if (document.body.classList.contains('mode-app')) {
        requestAnimationFrame(drawWave);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = waveCv.clientWidth, h = waveCv.clientHeight;
      if (!w || !h) { requestAnimationFrame(drawWave); return; }
      if (waveCv.width !== Math.round(w * dpr) || waveCv.height !== Math.round(h * dpr)) {
        waveCv.width = Math.round(w * dpr);
        waveCv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Background subtle grid
      ctx.fillStyle = '#070E0B';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(16,185,129,.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      const time = t * 0.0016;
      const drawBarWave = (color, amp, freq, phase, alpha) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const nx = x / w;
          const env = Math.sin(nx * Math.PI);
          const y = h / 2 +
            Math.sin(nx * freq + time * 2.2 + phase) * amp * env +
            Math.sin(nx * (freq * 2.1) - time * 1.6) * (amp * 0.35) * env;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      };

      drawBarWave('#64748B', 11, 22, 0.5, 0.35);
      drawBarWave('#10B981', 30, 14, 0, 0.9);
      drawBarWave('#A855F7', 22, 26, 2.2, 0.72);

      // Vertical frequency-pulse highlight bars
      const bars = 42;
      const slot = w / bars;
      for (let i = 0; i < bars; i++) {
        const nx = i / bars;
        const env = Math.sin(nx * Math.PI);
        const burst = Math.max(0, Math.sin(nx * 9 - time * 1.7));
        const bh = (6 + 44 * burst * Math.abs(Math.sin(i * 0.7 + time))) * env;
        ctx.fillStyle = nx > 0.56 && nx < 0.78 ? 'rgba(168,85,247,.38)' : 'rgba(16,185,129,.32)';
        ctx.fillRect(i * slot + slot * 0.25, h / 2 - bh / 2, slot * 0.5, bh);
      }

      // Live scanning line
      const sx = ((time * 0.16) % 1) * w;
      const g = ctx.createLinearGradient(sx - 28, 0, sx, 0);
      g.addColorStop(0, 'rgba(16,185,129,0)');
      g.addColorStop(1, 'rgba(110,231,183,.35)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 28, 0, 28, h);

      ctx.fillStyle = '#6EE7B7';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText('LIVE · 22.05 kHz · A06 EMERALD VALLEY', 10, 16);
      ctx.fillStyle = '#D8B4FE';
      ctx.fillText('NOVELTY 0.88', w - 84, h - 10);

      requestAnimationFrame(drawWave);
    }
    requestAnimationFrame(drawWave);
  }

  /* Interactive Multimodal Fusion Sandbox on the website */
  const fxAudio = document.getElementById('fx-audio');
  const fxVision = document.getElementById('fx-vision');
  const fxNov = document.getElementById('fx-nov');
  const fxBlur = document.getElementById('fx-blur');

  function updateSandbox() {
    if (!fxAudio || !fxVision || !fxNov || !fxBlur) return;
    const ia = parseFloat(fxAudio.value);
    const rawI = parseFloat(fxVision.value);
    const nov = parseFloat(fxNov.value);
    const blurred = fxBlur.checked;
    const plaus = 0.86;

    const wA = 0.4;
    const wI = blurred ? 0.2 : 0.4;
    const wM = 0.2;
    const ii = blurred ? rawI * 0.4 : rawI;
    const sum = wA + wI + wM;
    const fused = (wA * ia + wI * ii + wM * plaus) / sum;

    let verdict = 'Known species';
    let color = '#10B981';
    let ringVal = fused;
    let ringSub = 'fused confidence';
    let explain = 'High agreement across modalities with low open-set distance — auto-accepted into the biodiversity log.';

    if (nov >= 0.6) {
      verdict = 'Unknown · novel';
      color = '#A855F7';
      ringVal = nov;
      ringSub = 'novelty score';
      explain = 'Embedding distance ≥ 0.60 from every known prototype — escalated to the Priority Investigation Queue.';
    } else if (fused < 0.72) {
      verdict = 'Ambiguous · review';
      color = '#F59E0B';
      explain = 'Fused confidence fell below 0.72 without clearing the novelty threshold — deferred to a human expert.';
    }

    document.getElementById('fx-audio-val').textContent = ia.toFixed(2);
    document.getElementById('fx-vision-val').textContent = rawI.toFixed(2) + (blurred ? ' (×0.4)' : '');
    document.getElementById('fx-nov-val').textContent = nov.toFixed(2);

    const ring = document.getElementById('fx-ring');
    ring.style.setProperty('--c', color);
    ring.style.setProperty('--p', Math.round(ringVal * 100));
    ring.innerHTML = `<span>${Math.round(ringVal * 100)}%</span><small>${ringSub}</small>`;

    const vd = document.getElementById('fx-verdict');
    vd.style.setProperty('--c', color);
    vd.textContent = verdict;

    document.getElementById('fx-explain').textContent = explain;
    document.getElementById('fx-wa').textContent = Math.round((wA / sum) * 100) + '%';
    document.getElementById('fx-wi').textContent = Math.round((wI / sum) * 100) + '%';
    document.getElementById('fx-wm').textContent = Math.round((wM / sum) * 100) + '%';
  }
  [fxAudio, fxVision, fxNov, fxBlur].forEach(el => {
    if (el) el.addEventListener('input', updateSandbox);
  });
  updateSandbox();

  /* FAQ Accordion */
  document.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const ans = item.querySelector('.faq-a');
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(other => {
        other.classList.remove('open');
        other.querySelector('.faq-a').style.maxHeight = '0px';
      });
      if (!isOpen) {
        item.classList.add('open');
        ans.style.maxHeight = ans.scrollHeight + 'px';
      }
    });
  });

  /* Support URL hash shortcut (#platform) */
  if (location.hash === '#platform') {
    setTimeout(() => launchApp('overview'), 50);
  }
})();
