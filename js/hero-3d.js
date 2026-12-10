/*
 * 6 Trader — cinematic WebGL hero background.
 * A glowing 3D "candlestick city" with a cyan price ribbon, particle dust and
 * a camera that glides to a new vantage point on every hero slide.
 * Listens for the `hero:change` event fired by js/hero-slider.js.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const host = document.querySelector('[data-hero-3d]');
const hero = document.querySelector('[data-hero-slider]');

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

if (host && hero && webglOK()) init();

function init() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = window.innerWidth < 760;

  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.75));
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050508, 0.034);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);

  // ---------- Candlestick city ----------
  // Sparse, calm layout: few rows, wide spacing, pushed back from the camera
  const COLS = small ? 16 : 30;
  const ROWS = small ? 3 : 5;
  const GAP = 1.35;
  const count = COLS * ROWS;

  const bodyGeo = new THREE.BoxGeometry(0.34, 1, 0.34);
  bodyGeo.translate(0, 0.5, 0);
  const wickGeo = new THREE.BoxGeometry(0.05, 1, 0.05);
  wickGeo.translate(0, 0.5, 0);
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  const wickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  const wicks = new THREE.InstancedMesh(wickGeo, wickMat, count);
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wicks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const green = new THREE.Color(0x22c55e);
  const red = new THREE.Color(0xef4444);
  const white = new THREE.Color(0xe9e7ff);
  const purple = new THREE.Color(0xa855f7);

  const cells = [];
  let price = 0;
  for (let r = 0; r < ROWS; r++) {
    price = Math.sin(r) * 0.6;
    for (let c = 0; c < COLS; c++) {
      const o = price;
      price += Math.sin(c * 0.21 + r * 0.7) * 0.18 + (Math.random() - 0.47) * 0.35;
      const up = price >= o;
      const x = (c - COLS / 2) * GAP;
      const z = -8 - r * GAP * 3.2;
      const col = Math.random() < 0.04 ? white : up ? green : red;
      // fade rows toward purple in the distance for depth
      const tint = col.clone().lerp(purple, Math.min(0.8, 0.25 + r / ROWS)).multiplyScalar(0.8);
      cells.push({ x, z, o, c: price, up, phase: Math.random() * Math.PI * 2, speed: 0.4 + Math.random() * 0.6 });
      bodies.setColorAt(cells.length - 1, tint);
      wicks.setColorAt(cells.length - 1, tint);
    }
  }
  bodies.instanceColor.needsUpdate = true;
  wicks.instanceColor.needsUpdate = true;

  const city = new THREE.Group();
  city.add(bodies, wicks);
  city.position.y = -2.2;
  scene.add(city);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  function layoutCity(t) {
    for (let i = 0; i < cells.length; i++) {
      const k = cells[i];
      const wave = Math.sin(t * k.speed * 0.6 + k.phase) * 0.12 + Math.sin(t * 0.35 + k.x * 0.15 + k.z * 0.1) * 0.2;
      const base = 0.6 + Math.min(k.o, k.c) * 0.35 + wave;
      const h = Math.max(0.1, Math.abs(k.c - k.o) * 1.1 + 0.12);
      pos.set(k.x, Math.max(0, base), k.z);
      scl.set(1, h, 1);
      m4.compose(pos, q, scl);
      bodies.setMatrixAt(i, m4);
      pos.y = Math.max(0, base - 0.25);
      scl.set(1, h + 0.5, 1);
      m4.compose(pos, q, scl);
      wicks.setMatrixAt(i, m4);
    }
    bodies.instanceMatrix.needsUpdate = true;
    wicks.instanceMatrix.needsUpdate = true;
  }

  // ---------- Floor grid ----------
  const grid = new THREE.GridHelper(120, 120, 0x7c3aed, 0x2a1450);
  grid.material.transparent = true;
  grid.material.opacity = 0.14;
  grid.position.y = -2.21;
  grid.position.z = -20;
  scene.add(grid);

  // Horizon glow plane
  const glowTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(cv);
  })();

  const horizon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xa855f7, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  horizon.scale.set(70, 22, 1);
  horizon.position.set(0, 2, -48);
  scene.add(horizon);

  // ---------- Price ribbon ----------
  const ribbonPts = [];
  for (let i = 0; i <= 30; i++) {
    const x = (i - 15) * 1.6;
    const y = 2.2 + Math.sin(i * 0.45) * 0.9 + i * 0.09 + Math.sin(i * 1.3) * 0.25;
    ribbonPts.push(new THREE.Vector3(x, y, -3 - Math.sin(i * 0.2) * 2));
  }
  const curve = new THREE.CatmullRomCurve3(ribbonPts);
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 300, 0.045, 8, false),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  scene.add(ribbon);
  const ribbonGlow = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 300, 0.16, 8, false),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  scene.add(ribbonGlow);

  const comet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x9ff3ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  comet.scale.set(1.6, 1.6, 1);
  scene.add(comet);

  // ---------- Brand ring (echo of the 6 loop) ----------
  const ring = new THREE.Group();
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.05, 16, 160),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.85 })
  );
  const torus2 = new THREE.Mesh(
    new THREE.TorusGeometry(3.9, 0.018, 8, 160, Math.PI * 1.35),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.8 })
  );
  ring.add(torus, torus2);
  ring.position.set(5.5, 3.2, -9);
  ring.rotation.set(0.5, -0.5, 0);
  scene.add(ring);

  // ---------- Dust particles ----------
  const P = small ? 250 : 500;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(P * 3);
  const pCol = new Float32Array(P * 3);
  const cyan = new THREE.Color(0x22d3ee);
  for (let i = 0; i < P; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 60;
    pPos[i * 3 + 1] = Math.random() * 16 - 2;
    pPos[i * 3 + 2] = -Math.random() * 50 + 8;
    const cc = Math.random() > 0.5 ? cyan : purple;
    pCol[i * 3] = cc.r; pCol[i * 3 + 1] = cc.g; pCol[i * 3 + 2] = cc.b;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const dust = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.07, map: glowTex, vertexColors: true, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);

  // ---------- Post-processing ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.22);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- Camera shots (one per slide) ----------
  const shots = [
    { pos: [0, 2.6, 9], look: [0, 1.2, -8], ring: 1 },      // brand — wide establishing
    { pos: [-5, 1.6, 6], look: [2, 1.6, -10], ring: 0.3 },   // markets — low, along the candles
    { pos: [6, 5.5, 8], look: [-1, 0, -12], ring: 0.6 },     // multi-broker — high crane
    { pos: [0, 1.2, 5], look: [0, 2.2, -14], ring: 0.9 },    // control — gentle push-in
  ];
  const camPos = new THREE.Vector3(0, 9, 22); // start far out: intro dolly
  const camLook = new THREE.Vector3(0, 1, -6);
  const tgtPos = new THREE.Vector3(...shots[0].pos);
  const tgtLook = new THREE.Vector3(...shots[0].look);
  let ringTarget = shots[0].ring;

  hero.addEventListener('hero:change', (e) => {
    const s = shots[e.detail.index % shots.length];
    tgtPos.set(...s.pos);
    tgtLook.set(...s.look);
    ringTarget = s.ring;
    pulse = 1;
  });

  // ---------- Pointer parallax ----------
  const mouse = new THREE.Vector2();
  const mouseS = new THREE.Vector2();
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });

  // ---------- Resize ----------
  function resize() {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 62 : 48;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Loop ----------
  let running = true;
  let pulse = 0;
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();

  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    layoutCity(t);

    const k = 1 - Math.pow(0.0009, dt * 0.55); // smooth, frame-rate independent ease
    camPos.lerp(tgtPos, k);
    camLook.lerp(tgtLook, k);
    mouseS.lerp(mouse, 1 - Math.pow(0.001, dt));
    camera.position.set(camPos.x + mouseS.x * 2.2, camPos.y - mouseS.y * 1.2, camPos.z);
    tmp.copy(camLook);
    tmp.x += mouseS.x * 0.8;
    camera.lookAt(tmp);
    camera.rotation.z += Math.sin(t * 0.3) * 0.004; // handheld drift

    const u = (t * 0.06) % 1;
    comet.position.copy(curve.getPointAt(u));
    comet.material.opacity = Math.sin(u * Math.PI);

    ring.rotation.z = t * 0.15;
    torus2.rotation.z = -t * 0.35;
    const rs = THREE.MathUtils.lerp(ring.scale.x, ringTarget, k);
    ring.scale.setScalar(rs);

    dust.rotation.y = t * 0.01;
    dust.position.y = Math.sin(t * 0.2) * 0.3;

    pulse *= Math.pow(0.02, dt);
    bloom.strength = (small ? 0.5 : 0.6) + pulse * 0.6;
    horizon.material.opacity = 0.32 + Math.sin(t * 0.8) * 0.05 + pulse * 0.2;

    composer.render(dt);
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    clock.getDelta();
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  if (reduceMotion) {
    camPos.copy(tgtPos);
    camLook.copy(tgtLook);
    running = true;
    frame();
    running = false;
    hero.addEventListener('hero:change', () => { camPos.copy(tgtPos); camLook.copy(tgtLook); running = true; frame(); running = false; });
  } else {
    requestAnimationFrame(frame);
    new IntersectionObserver((ents) => ents.forEach((e) => (e.isIntersecting ? start() : stop()))).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

  hero.classList.add('has-3d');
}
