/* Bouncing Ogata in the title area + shiitake feeding. Purely decorative. */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const og = document.getElementById('ogata');
  const shadow = document.getElementById('ogataShadow');
  if (!stage || !og || !shadow) return;
  const img = og.querySelector('img');
  const FACES = { default: 'img/ogata/default.png', munch: 'img/ogata/munch.png', sad: 'img/ogata/sad.png' };
  Object.values(FACES).forEach((src) => { const i = new Image(); i.src = src; });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let face = 'default';
  function setFace(f) { if (f !== face) { face = f; img.src = FACES[f]; } }

  // ---------- physics state (stage coordinates, y = bottom of the chin) ----------
  const G = 2200;
  const st = {
    x: 0, y: 0, vx: 0, vy: 0,
    s: 0, sv: 0,              // squash spring (positive = squashed, negative = stretched)
    onGround: true, groundT: 0,
    mode: 'normal',           // normal | eat | sad
    eatT: 0, munchT: 0, sadUntil: 0,
    dragging: false,
  };
  let W = 0, H = 0, size = 0, h = 0, groundY = 0, maxRise = 0;
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    size = og.offsetWidth; h = size * 283 / 256;
    groundY = H - 12;
    maxRise = Math.max(20, groundY - h - 6);
    st.x = clamp(st.x, 0, Math.max(0, W - size));
  }
  measure();
  st.x = W * 0.62 - size / 2; st.y = groundY; st.vx = rand(70, 110) * (Math.random() < .5 ? -1 : 1);
  addEventListener('resize', () => { measure(); if (st.onGround) st.y = groundY; draw(); });

  function jump(power = rand(0.55, 1)) {
    const v = Math.sqrt(2 * G * maxRise * clamp(power, 0.1, 1));
    st.vy = -v; st.onGround = false; st.sv -= 4.5;
  }

  function step(dt, now) {
    // spring for squash & stretch
    st.sv += (-650 * st.s - 16 * st.sv) * dt;
    st.s = clamp(st.s + st.sv * dt, -0.3, 0.38);

    if (st.mode === 'eat') {
      st.eatT -= dt; st.munchT -= dt;
      if (st.munchT <= 0) {
        st.munchT = 0.2;
        const next = face === 'munch' ? 'default' : 'munch';
        setFace(next);
        if (next === 'munch') st.sv += 3.2;
      }
      if (st.eatT <= 0) { st.mode = 'sad'; st.sadUntil = now + 30000; setFace('sad'); st.groundT = 0.6; }
    } else if (st.mode === 'sad' && now > st.sadUntil) {
      st.mode = 'normal'; setFace('default'); jump(1);
    }
    if (reduced) return;

    const sad = st.mode === 'sad';
    if (st.onGround) {
      st.y = groundY;
      if (st.mode !== 'eat') {
        st.groundT -= dt;
        if (st.groundT <= 0) {
          if (Math.random() < 0.12) st.vx = -st.vx;           // change of heart
          jump(sad ? rand(0.12, 0.3) : Math.random() < 0.15 ? 1 : rand(0.35, 0.8));
        }
      }
    } else {
      st.vy += G * dt;
      st.y += st.vy * dt;
      const speed = sad ? 0.35 : st.dragging ? 0.4 : 1;
      st.x += st.vx * speed * dt;
      if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx); }
      if (st.x > W - size) { st.x = W - size; st.vx = -Math.abs(st.vx); }
      if (st.y >= groundY) {
        st.y = groundY; st.onGround = true;
        st.sv += clamp(st.vy, 0, 1400) * 0.011;               // landing squash
        st.vy = 0;
        st.groundT = sad ? rand(0.5, 0.9) : rand(0.08, 0.22);
      }
    }
  }

  function draw() {
    const air = groundY - st.y;
    const stretch = st.onGround ? 0 : clamp(Math.abs(st.vy) * 0.00022, 0, 0.12);
    const sy = (1 - st.s) * (1 + stretch);
    const sx = (1 + st.s * 0.8) * (1 - stretch * 0.6);
    const tilt = st.onGround ? 0 : clamp(st.vx * 0.06, -8, 8) * (st.mode === 'sad' ? 0.4 : 1);
    og.style.transform = `translate3d(${st.x.toFixed(1)}px, ${(st.y - h).toFixed(1)}px, 0)`;
    img.style.transform = `rotate(${tilt.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    const k = clamp(1 - air / (maxRise * 1.6), 0.35, 1);
    const sh = shadow.offsetHeight || size * 0.22;
    shadow.style.transform = `translate3d(${st.x.toFixed(1)}px, ${(groundY - sh / 2).toFixed(1)}px, 0) scale(${(k * (1 + st.s * 0.5)).toFixed(3)}, ${k.toFixed(3)})`;
    shadow.style.opacity = (0.35 + 0.65 * k).toFixed(2);
  }

  // ---------- loop, only while the header is on screen ----------
  let raf = 0, last = 0, visible = true;
  function frame(t) {
    const dt = Math.min(0.033, (t - last) / 1000 || 0);
    last = t;
    step(dt, performance.now());
    draw();
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  let ratio = 1;
  new IntersectionObserver(([e]) => { ratio = e.intersectionRatio; visible = e.isIntersecting; visible ? start() : stop(); }, { threshold: [0, 0.4, 1] }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  draw();
  start();

  // tap Ogata → big hop
  og.addEventListener('click', () => {
    if (st.mode === 'eat') return;
    if (reduced) { st.sv += 4; return; }
    if (st.onGround) jump(1); else st.vy = Math.min(st.vy, -300);
  });

  // ---------- shiitake ----------
  let shroom = null, lifeTimer = 0, spawnTimer = 0;
  function schedule(sec) { clearTimeout(spawnTimer); spawnTimer = setTimeout(trySpawn, sec * 1000); }
  function canSpawn() {
    return !shroom && !document.hidden && ratio >= 0.4 && st.mode !== 'eat' && !document.querySelector('dialog[open]');
  }
  function trySpawn() { canSpawn() ? spawn() : schedule(6); }
  // Outer box is moved only with a GPU transform (no left/top, no CSS filter):
  // iPhone Safari leaves smeared trails when a filtered element is repositioned.
  function place(el, x, y) { el._x = x; el._y = y; el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; }
  function spawn() {
    if (shroom) return;
    const el = document.createElement('div');
    el.className = 'shiitake';
    el.title = '尾形にあげる？（ドラッグ）';
    el.innerHTML = '<div class="sh-anim"><img class="sh-shadow" src="img/ogata/shiitake-shadow.png" alt="" draggable="false"><img class="sh-body" src="img/ogata/shiitake.png" alt="しいたけ" draggable="false"></div>';
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    place(el, scrollX + rand(12, vw - 70), scrollY + rand(Math.min(80, vh * 0.15), vh - 90));
    document.body.appendChild(el);
    shroom = el;
    armLife(25);
    makeDraggable(el);
  }
  function armLife(sec) {
    clearTimeout(lifeTimer);
    lifeTimer = setTimeout(() => removeShroom(true), sec * 1000);
  }
  function removeShroom(animated) {
    const el = shroom; if (!el) return;
    shroom = null; clearTimeout(lifeTimer);
    if (animated) { el.classList.add('bye'); setTimeout(() => el.remove(), 450); } else el.remove();
    schedule(rand(30, 80));
  }
  function makeDraggable(el) {
    let ox = 0, oy = 0, id = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId; el.setPointerCapture(id);
      const r = el.getBoundingClientRect();
      ox = e.clientX - r.left; oy = e.clientY - r.top;
      el.classList.add('dragging'); st.dragging = true;
      clearTimeout(lifeTimer);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      place(el, e.clientX - ox + scrollX, e.clientY - oy + scrollY);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; st.dragging = false;
      el.classList.remove('dragging');
      const s = el.getBoundingClientRect(), o = og.getBoundingClientRect();
      const cx = s.left + s.width / 2, cy = s.top + s.height / 2, pad = 16;
      if (st.mode !== 'eat' && cx > o.left - pad && cx < o.right + pad && cy > o.top - pad && cy < o.bottom + pad) feed(el, o);
      else armLife(15);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  function feed(el, o) {
    shroom = null; clearTimeout(lifeTimer);
    // gulp: fly into the mouth
    el.classList.add('gulp');
    el.style.transition = 'transform .2s ease-in, opacity .2s';
    place(el, o.left + o.width / 2 - el.offsetWidth / 2 + scrollX, o.top + o.height * 0.62 - el.offsetHeight / 2 + scrollY);
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
    // start munching where he is
    st.mode = 'eat'; st.eatT = 3; st.munchT = 0;
    if (!reduced) { st.vx = Math.abs(st.vx) * (st.x < W / 2 ? 1 : -1); }
    if (!st.onGround) { st.vy = Math.max(st.vy, 200); }
    schedule(rand(45, 90));
  }

  schedule(rand(12, 25));
  // handy for testing: kyosaOgata.spawn()
  window.kyosaOgata = { spawn: () => { removeShroom(false); spawn(); }, state: st };
})();
