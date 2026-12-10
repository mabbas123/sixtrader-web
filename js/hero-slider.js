(function () {
  const root = document.querySelector('[data-hero-slider]');
  if (!root) return;

  const scenes = Array.from(root.querySelectorAll('.hero-scene'));
  const dotsWrap = root.querySelector('[data-hero-dots]');
  const prevBtn = root.querySelector('[data-hero-prev]');
  const nextBtn = root.querySelector('[data-hero-next]');
  const icon = root.querySelector('[data-hero-icon]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let index = 0;
  let timer = null;
  let dragging = false;
  let startX = 0;
  let deltaX = 0;

  function render() {
    scenes.forEach((scene, i) => {
      scene.classList.toggle('is-active', i === index);
      scene.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    if (dotsWrap) {
      Array.from(dotsWrap.children).forEach((dot, i) => {
        dot.classList.toggle('is-active', i === index);
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    }
  }

  function go(to) {
    index = (to + scenes.length) % scenes.length;
    render();
  }

  function next() { go(index + 1); }
  function prev() { go(index - 1); }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start() {
    if (reduceMotion || scenes.length < 2) return;
    stop();
    timer = setInterval(next, 6500);
  }

  if (dotsWrap) {
    scenes.forEach((_, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hero-dot' + (i === 0 ? ' is-active' : '');
      btn.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      btn.addEventListener('click', () => {
        go(i);
        start();
      });
      dotsWrap.appendChild(btn);
    });
  }

  if (prevBtn) prevBtn.addEventListener('click', () => { prev(); start(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { next(); start(); });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { next(); start(); }
    if (e.key === 'ArrowLeft') { prev(); start(); }
  });

  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button')) return;
    dragging = true;
    startX = e.clientX;
    deltaX = 0;
    root.classList.add('is-dragging');
    root.setPointerCapture(e.pointerId);
    stop();
  });

  root.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    deltaX = e.clientX - startX;
    if (icon && !reduceMotion) {
      const tilt = Math.max(-12, Math.min(12, deltaX / 18));
      icon.style.transform = `rotateY(${tilt}deg) rotateX(${-tilt / 3}deg)`;
    }
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    root.classList.remove('is-dragging');
    if (icon) icon.style.transform = '';
    if (Math.abs(deltaX) > 60) {
      if (deltaX < 0) next();
      else prev();
    }
    start();
  }

  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', () => {
    if (!dragging) start();
  });

  if (icon && !reduceMotion) {
    root.addEventListener('pointermove', (e) => {
      if (dragging) return;
      const rect = root.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      icon.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 10}deg)`;
    });
  }

  const particles = root.querySelector('[data-particles]');
  if (particles && !reduceMotion) {
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      p.style.left = Math.random() * 100 + '%';
      p.style.bottom = Math.random() * 20 + '%';
      p.style.animationDuration = 8 + Math.random() * 10 + 's';
      p.style.animationDelay = Math.random() * 8 + 's';
      p.style.background = Math.random() > 0.5 ? '#22d3ee' : '#a855f7';
      particles.appendChild(p);
    }
  }

  render();
  start();
})();
