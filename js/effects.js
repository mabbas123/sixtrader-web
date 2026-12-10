/*
 * 6 Trader — page effects: scroll reveals, 3D tilt cards,
 * scroll-driven device unfold, and the 3D app-screen coverflow.
 */
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Reveal on scroll ----------
  const reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  // ---------- 3D tilt + glare ----------
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      const max = parseFloat(el.dataset.tilt) || 10;
      let raf = 0;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--rx', ((0.5 - y) * max).toFixed(2) + 'deg');
          el.style.setProperty('--ry', ((x - 0.5) * max).toFixed(2) + 'deg');
          el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
          el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
          el.classList.add('is-tilting');
        });
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
        el.classList.remove('is-tilting');
      });
    });
  }

  // ---------- Scroll-driven 3D (laptop unfold etc.) ----------
  const scrollers = Array.from(document.querySelectorAll('[data-scroll-3d]'));
  if (scrollers.length) {
    const update = () => {
      const vh = window.innerHeight;
      scrollers.forEach((el) => {
        const r = el.getBoundingClientRect();
        // 0 when the element's top enters the bottom of the viewport, 1 when its centre reaches 55% height
        const p = reduceMotion ? 1 : (vh - r.top) / (vh * 0.45 + r.height * 0.5);
        el.style.setProperty('--sp', Math.max(0, Math.min(1, p)).toFixed(3));
      });
    };
    let raf = 0;
    window.addEventListener('scroll', () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  // ---------- Coverflow ----------
  document.querySelectorAll('[data-coverflow]').forEach((wrap) => {
    const items = Array.from(wrap.querySelectorAll('.cf-item'));
    const caption = wrap.parentElement.querySelector('[data-cf-caption]');
    const prev = wrap.parentElement.querySelector('[data-cf-prev]');
    const next = wrap.parentElement.querySelector('[data-cf-next]');
    let active = Math.floor(items.length / 2);
    let startX = 0, dx = 0, down = false;

    function layout() {
      items.forEach((it, i) => {
        const o = i - active;
        const a = Math.abs(o);
        it.style.setProperty('--o', o);
        it.style.setProperty('--a', a);
        it.style.zIndex = String(100 - a);
        it.classList.toggle('is-active', o === 0);
        it.setAttribute('aria-hidden', o === 0 ? 'false' : 'true');
      });
      if (caption) {
        const it = items[active];
        caption.innerHTML = `<b>${it.dataset.title}</b><span>${it.dataset.desc}</span>`;
      }
    }
    const go = (i) => { active = Math.max(0, Math.min(items.length - 1, i)); layout(); };

    items.forEach((it, i) => it.addEventListener('click', () => { if (Math.abs(dx) < 8) go(i); }));
    prev && prev.addEventListener('click', () => go(active - 1));
    next && next.addEventListener('click', () => go(active + 1));
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') go(active - 1);
      if (e.key === 'ArrowRight') go(active + 1);
    });
    wrap.addEventListener('pointerdown', (e) => { down = true; startX = e.clientX; dx = 0; });
    window.addEventListener('pointermove', (e) => { if (down) dx = e.clientX - startX; });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (Math.abs(dx) > 50) go(active + (dx < 0 ? 1 : -1));
      setTimeout(() => { dx = 0; }, 0);
    });
    layout();
  });

  // ---------- Animated counters ----------
  document.querySelectorAll('[data-count-to]').forEach((el) => {
    const target = parseFloat(el.dataset.countTo);
    const suffix = el.dataset.suffix || '';
    if (reduceMotion || !('IntersectionObserver' in window)) { el.textContent = target + suffix; return; }
    const io = new IntersectionObserver((ents) => {
      if (!ents[0].isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1600);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(target * e) + suffix;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    io.observe(el);
  });
})();
