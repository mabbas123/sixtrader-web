/*
 * 6 Trader — cinematic hero slider.
 * Word-by-word title reveals, timed progress bars, drag / swipe / keys,
 * pointer parallax and spotlight, light flare between scenes, scroll fade.
 * Fires `hero:change` ({ detail: { index } }) for js/hero-3d.js.
 */
(function () {
  const root = document.querySelector('[data-hero-slider]');
  if (!root) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DURATION = 7000;

  const slider = root.querySelector('.hero-slider');
  const scenes = Array.from(root.querySelectorAll('.hero-scene'));
  const dotsWrap = root.querySelector('[data-hero-dots]');
  const prevBtn = root.querySelector('[data-hero-prev]');
  const nextBtn = root.querySelector('[data-hero-next]');
  const countEl = root.querySelector('[data-hero-count]');
  const bigNum = root.querySelector('[data-hero-bignum]');
  const flare = root.querySelector('.hero-flare');

  // ---------- Split headlines into words ----------
  scenes.forEach((scene) => {
    const h = scene.querySelector('h1, h2');
    if (!h) return;
    let i = 0;
    const out = [];
    h.childNodes.forEach((node) => {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) out.push(document.createTextNode(' '));
          else out.push(wrap(document.createTextNode(part), i++));
        });
      } else {
        out.push(wrap(node.cloneNode(true), i++));
      }
    });
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    h.textContent = '';
    out.forEach((n) => h.appendChild(n));
  });

  function wrap(node, i) {
    const outer = document.createElement('span');
    outer.className = 'w';
    outer.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span');
    inner.style.setProperty('--i', i);
    inner.appendChild(node);
    outer.appendChild(inner);
    return outer;
  }

  // ---------- State ----------
  let index = 0;
  let elapsed = 0;
  let last = performance.now();
  let paused = false;
  let dragging = false;
  let startX = 0;
  let deltaX = 0;

  const dots = scenes.map((scene, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hero-dot';
    btn.setAttribute('aria-label', 'Go to slide ' + (i + 1));
    const label = document.createElement('span');
    label.textContent = scene.dataset.label || 'Scene ' + (i + 1);
    btn.appendChild(label);
    btn.addEventListener('click', () => go(i));
    dotsWrap && dotsWrap.appendChild(btn);
    return btn;
  });

  const pad = (n) => String(n).padStart(2, '0');

  function render(first) {
    scenes.forEach((scene, i) => {
      const on = i === index;
      scene.classList.toggle('is-active', on);
      scene.setAttribute('aria-hidden', on ? 'false' : 'true');
      scene.inert = !on;
    });
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === index);
      d.setAttribute('aria-current', i === index ? 'true' : 'false');
      d.style.setProperty('--p', i < index ? 1 : 0);
    });
    if (countEl) countEl.innerHTML = `<b>${pad(index + 1)}</b> / ${pad(scenes.length)}`;
    if (bigNum) {
      bigNum.classList.add('swap');
      bigNum.textContent = pad(index + 1);
      requestAnimationFrame(() => requestAnimationFrame(() => bigNum.classList.remove('swap')));
    }
    if (!first && flare && !reduceMotion) {
      flare.classList.remove('go');
      void flare.offsetWidth;
      flare.classList.add('go');
    }
    root.dispatchEvent(new CustomEvent('hero:change', { detail: { index } }));
  }

  function go(to) {
    const n = (to + scenes.length) % scenes.length;
    if (n === index) return;
    index = n;
    elapsed = 0;
    render(false);
  }
  const next = () => go(index + 1);
  const prev = () => go(index - 1);

  // ---------- Autoplay with visible progress ----------
  function frame(now) {
    const dt = now - last;
    last = now;
    if (!paused && !dragging && !document.hidden && !reduceMotion) {
      elapsed += dt;
      if (elapsed >= DURATION) next();
    }
    const d = dots[index];
    if (d) d.style.setProperty('--p', reduceMotion ? 1 : Math.min(1, elapsed / DURATION));
    requestAnimationFrame(frame);
  }

  // ---------- Inputs ----------
  prevBtn && prevBtn.addEventListener('click', prev);
  nextBtn && nextBtn.addEventListener('click', next);

  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  });

  root.addEventListener('focusin', (e) => { paused = e.target !== root && e.target.matches(':focus-visible'); });
  root.addEventListener('focusout', () => { paused = false; });

  slider.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button')) return;
    dragging = true;
    startX = e.clientX;
    deltaX = 0;
    slider.classList.add('is-dragging');
    slider.setPointerCapture(e.pointerId);
  });
  slider.addEventListener('pointermove', (e) => {
    if (dragging) deltaX = e.clientX - startX;
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    slider.classList.remove('is-dragging');
    if (Math.abs(deltaX) > 60) (deltaX < 0 ? next : prev)();
  }
  slider.addEventListener('pointerup', endDrag);
  slider.addEventListener('pointercancel', endDrag);

  // ---------- Parallax + spotlight ----------
  if (!reduceMotion) {
    let raf = 0;
    let mx = 0, my = 0, cx = 0, cy = 0;
    root.addEventListener('pointermove', (e) => {
      const r = root.getBoundingClientRect();
      cx = e.clientX - r.left;
      cy = e.clientY - r.top;
      mx = cx / r.width - 0.5;
      my = cy / r.height - 0.5;
      if (dragging) mx += Math.max(-0.4, Math.min(0.4, deltaX / 900));
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        root.style.setProperty('--mx', mx.toFixed(3));
        root.style.setProperty('--my', my.toFixed(3));
        root.style.setProperty('--cx', cx + 'px');
        root.style.setProperty('--cy', cy + 'px');
        root.querySelectorAll('.is-active .phone-glare').forEach((g) => g.style.setProperty('--glare-x', (50 + mx * 120) + '%'));
      });
    });
    root.addEventListener('pointerleave', () => {
      root.style.setProperty('--mx', 0);
      root.style.setProperty('--my', 0);
    });

    // Gentle device-tilt parallax on phones/tablets
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      root.style.setProperty('--mx', (Math.max(-30, Math.min(30, e.gamma)) / 60).toFixed(3));
      root.style.setProperty('--my', (Math.max(-30, Math.min(30, e.beta - 45)) / 60).toFixed(3));
    });

    // Scroll: hero content drifts down and fades as you leave
    let sraf = 0;
    window.addEventListener('scroll', () => {
      if (sraf) return;
      sraf = requestAnimationFrame(() => {
        sraf = 0;
        const p = Math.min(1, Math.max(0, window.scrollY / (root.offsetHeight * 0.9)));
        root.style.setProperty('--scroll', p.toFixed(3));
      });
    }, { passive: true });
  }

  // ---------- Fit phones to the stage on every screen size ----------
  // Phone height = 280 * s * 19.3 / 9 ≈ 600 * s. Leave room for the bob,
  // the 3D tilt and the logo badge so nothing spills out top or bottom.
  function fit() {
    root.querySelectorAll('.hero-stage').forEach((stage) => {
      const h = stage.clientHeight;
      const w = stage.clientWidth;
      if (!h || !w) return;
      const s = Math.max(0.3, Math.min(1.08, (h * 0.88) / 600, (w * 0.6) / 280));
      stage.style.setProperty('--fit', s.toFixed(3));
    });
  }
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 250));

  render(true);
  requestAnimationFrame(frame);
})();
