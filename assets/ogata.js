/* Bouncing Ogata in the title area + snack feeding. Purely decorative.
 *  - tap him: hop. Tap 5 times quickly: mad for 5 s.
 *  - now and then he slowly rolls along the ground.
 *  - a snack pops up now and then, anywhere on the page. Drag it onto him
 *    (dragging near the top/bottom edge scrolls the page):
 *      shiitake → munch 3 s → sad 30 s
 *      anko nabe (anglerfish hotpot) → munch 3 s → happy 30 s
 *      riceball → munch 3 s → sleepy 30 s
 *      sushi → munch 3 s → cat 30 s
 *      tattoo (the skin) → no munching, he puts it on → smug 30 s
 */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const og = document.getElementById('ogata');
  const shadow = document.getElementById('ogataShadow');
  if (!stage || !og || !shadow) return;
  const img = og.querySelector('img');
  const FACES = {};
  ['default', 'munch', 'sad', 'happy', 'mad', 'sleepy', 'cat', 'smug', 'brainfreeze', 'meh', 'hot', 'fishogata', 'hatogata'].forEach((f) => { FACES[f] = `img/ogata/${f}.png`; new Image().src = FACES[f]; });
  const SNACKS = {
    shiitake: { src: 'img/ogata/shiitake.png', shadow: 'img/ogata/shiitake-shadow.png', alt: 'しいたけ', mood: 'sad', weight: 1 },
    anko: { src: 'img/ogata/anko.png', shadow: 'img/ogata/anko-shadow.png', alt: 'あんこう鍋', mood: 'happy', weight: 1 },
    riceball: { src: 'img/ogata/riceball.png', shadow: 'img/ogata/riceball-shadow.png', alt: 'おにぎり', mood: 'sleepy', weight: 1 },
    sushi: { src: 'img/ogata/sushi.png', shadow: 'img/ogata/sushi-shadow.png', alt: 'お寿司', mood: 'cat', weight: 1 },
    tattoo: { src: 'img/ogata/tattoo.png', shadow: 'img/ogata/tattoo-shadow.png', alt: '刺青人皮', mood: 'smug', weight: 1, wear: true },
    brain: { src: 'img/ogata/brain.png', shadow: 'img/ogata/brain-shadow.png', alt: '脳みそ', mood: 'brainfreeze', weight: 1 },
    hoshigaki: { src: 'img/ogata/hoshigaki.png', shadow: 'img/ogata/hoshigaki-shadow.png', alt: '干し柿', mood: 'meh', weight: 1 },
    otter: { src: 'img/ogata/otter.png', shadow: 'img/ogata/otter-shadow.png', alt: 'カワウソ鍋', mood: 'hot', weight: 1 },
    fish: { src: 'img/ogata/fish.png', shadow: 'img/ogata/fish-shadow.png', alt: 'チョウザメ', mood: 'fishogata', weight: 1, wear: true },
    hat: { src: 'img/ogata/hat.png', shadow: 'img/ogata/hat-shadow.png', alt: '軍帽', mood: 'hatogata', weight: 1, wear: true },
  };
  function pickSnack() {
    const ks = Object.keys(SNACKS), tot = ks.reduce((a, k) => a + SNACKS[k].weight, 0);
    let r = Math.random() * tot;
    for (const k of ks) { r -= SNACKS[k].weight; if (r <= 0) return k; }
    return ks[0];
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MOOD_FACE = { normal: 'default', sad: 'sad', happy: 'happy', sleepy: 'sleepy', cat: 'cat', smug: 'smug', brainfreeze: 'brainfreeze', meh: 'meh', hot: 'hot', fishogata: 'fishogata', hatogata: 'hatogata' };

  let face = 'default';
  const WIDE = { fishogata: [274, 9] };
  function setFace(f) {
    if (f === face) return;
    face = f; img.src = FACES[f];
    const w = WIDE[f];
    img.style.width = w ? `${(w[0] / 256 * 100).toFixed(2)}%` : '';
    img.style.left = w ? `${(-w[1] / 256 * 100).toFixed(2)}%` : '';
  }

  // ---------- state (stage coordinates, y = bottom of the chin) ----------
  const G = 2200;
  const st = {
    x: 0, y: 0, vx: 0, vy: 0,
    s: 0, sv: 0,              // squash spring (positive = squashed, negative = stretched)
    onGround: true, groundT: 0,
    mood: 'normal', moodUntil: 0,   // normal | sad | happy | sleepy | cat | smug
    action: null, actionT: 0,       // null | eat | mad
    munchT: 0, munchOn: false, food: null,
    taps: 0, lastTap: 0,
    dragging: false,
    rot: 0, rollDir: 1, rollLeft: 0, nextRoll: 0,   // rolling (degrees)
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
  function currentFace() {
    if (st.action === 'eat') return st.munchOn ? 'munch' : 'default';
    if (st.action === 'mad') return 'mad';
    if (st.action === 'roll' && st.mood === 'normal') return 'default';
    return MOOD_FACE[st.mood];
  }
  function setMood(m, ms = 30000) { st.mood = m; st.moodUntil = performance.now() + ms; }

  // movement personality per state
  function style() {
    if (st.action === 'mad') return { power: () => rand(0.12, 0.25), pause: () => rand(0.02, 0.06), speed: 2.2, tilt: 1.6 };
    if (st.mood === 'sad') return { power: () => rand(0.12, 0.3), pause: () => rand(0.5, 0.9), speed: 0.35, tilt: 0.4 };
    if (st.mood === 'sleepy') return { power: () => rand(0.06, 0.16), pause: () => rand(1.2, 2.4), speed: 0.25, tilt: 0.3 };
    if (st.mood === 'cat') return { power: () => (Math.random() < 0.2 ? 1 : rand(0.15, 0.35)), pause: () => rand(0.03, 0.12), speed: 1.9, tilt: 1.8 };
    if (st.mood === 'smug') return { power: () => rand(0.4, 0.55), pause: () => rand(0.3, 0.5), speed: 0.7, tilt: 0.5 };
    if (st.mood === 'brainfreeze') return { power: () => rand(0.05, 0.12), pause: () => rand(0.8, 1.6), speed: 0.15, tilt: 0.2 };
    if (st.mood === 'meh') return { power: () => rand(0.15, 0.3), pause: () => rand(0.6, 1), speed: 0.5, tilt: 0.3 };
    if (st.mood === 'hot') return { power: () => rand(0.3, 0.6), pause: () => rand(0.05, 0.15), speed: 1.6, tilt: 1.2 };
    if (st.mood === 'happy') return { power: () => rand(0.75, 1), pause: () => rand(0.04, 0.12), speed: 1.4, tilt: 1.5 };
    return { power: () => (Math.random() < 0.15 ? 1 : rand(0.35, 0.8)), pause: () => rand(0.08, 0.22), speed: 1, tilt: 1 };
  }

  function step(dt, now) {
    // squash & stretch spring
    st.sv += (-650 * st.s - 16 * st.sv) * dt;
    st.s = clamp(st.s + st.sv * dt, -0.3, 0.38);

    // timers
    if (st.action === 'eat') {
      st.actionT -= dt; st.munchT -= dt;
      if (st.munchT <= 0) { st.munchT = 0.2; st.munchOn = !st.munchOn; if (st.munchOn) st.sv += 3.2; }
      if (st.actionT <= 0) { st.action = null; setMood(SNACKS[st.food].mood); st.groundT = 0.4; }
    } else if (st.action === 'mad') {
      st.actionT -= dt;
      if (st.actionT <= 0) st.action = null;
    }
    if (st.mood !== 'normal' && now > st.moodUntil && st.action !== 'eat') { st.mood = 'normal'; if (!reduced && st.onGround) jump(1); }
    setFace(currentFace());
    if (reduced) return;

    const sty = style();
    if (st.action === 'roll') { roll(dt, now); return; }
    if (st.onGround) {
      st.y = groundY;
      if (st.action !== 'eat') {
        st.groundT -= dt;
        if (st.groundT <= 0) {
          if (Math.random() < (st.mood === 'cat' ? 0.35 : 0.12)) st.vx = -st.vx;   // change of heart (cats: often)
          if (!st.action && now > st.nextRoll && Math.random() < 0.08) startRoll();
          else jump(sty.power());
        }
      }
    } else {
      st.vy += G * dt;
      st.y += st.vy * dt;
      const speed = st.action === 'eat' ? 0 : sty.speed * (st.dragging ? 0.4 : 1);
      st.x += st.vx * speed * dt;
      if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx); }
      if (st.x > W - size) { st.x = W - size; st.vx = -Math.abs(st.vx); }
      if (st.y >= groundY) {
        st.y = groundY; st.onGround = true;
        st.sv += clamp(st.vy, 0, 1400) * 0.011;               // landing squash
        st.vy = 0;
        st.groundT = sty.pause();
      }
    }
  }

  // ---------- slow roll: one or two full turns along the ground ----------
  const ROLL_SPEED = 140;   // degrees per second (sad: slower)
  function startRoll() {
    st.action = 'roll';
    st.rollDir = st.vx >= 0 ? 1 : -1;
    st.rollLeft = 360 * (Math.random() < 0.7 ? 1 : 2);
    st.rot = 0;
  }
  function endRoll(now) {
    st.action = null; st.rot = 0; st.groundT = 0.5;
    st.nextRoll = now + rand(15000, 35000);
    st.sv += 2.5;
  }
  function roll(dt, now) {
    const w = ROLL_SPEED * (st.mood === 'sad' || st.mood === 'sleepy' ? 0.6 : 1) * dt;
    const r = size * 0.45;
    st.rot += st.rollDir * w;
    st.rollLeft -= w;
    st.x += st.rollDir * (w * Math.PI / 180) * r;
    if (st.x < 0) { st.x = 0; st.rollDir = 1; }
    if (st.x > W - size) { st.x = W - size; st.rollDir = -1; }
    if (st.rollLeft <= 0) {
      // finish upright: keep going until the turn lines up with 0°
      const m = ((st.rot % 360) + 360) % 360;
      if (m < w * 1.5 || 360 - m < w * 1.5) endRoll(now);
    }
  }

  function draw() {
    const air = groundY - st.y;
    const stretch = st.onGround ? 0 : clamp(Math.abs(st.vy) * 0.00022, 0, 0.12);
    const sy = (1 - st.s) * (1 + stretch);
    const sx = (1 + st.s * 0.8) * (1 - stretch * 0.6);
    let tilt = st.onGround ? 0 : clamp(st.vx * 0.06, -8, 8) * (reduced ? 1 : style().tilt);
    let shake = 0;
    if (st.action === 'mad') { shake = rand(-2.5, 2.5); tilt += rand(-4, 4); }
    let lift = 0, spin = '';
    if (st.rot) {
      // rotate about the head's centre; keep the (roughly oval) head resting on the ground
      const a = st.rot * Math.PI / 180, hh = h / 2;
      const support = Math.hypot(size * 0.45 * Math.sin(a), h * 0.47 * Math.cos(a));
      lift = h * 0.47 - support;
      spin = `translateY(${(-hh).toFixed(1)}px) rotate(${st.rot.toFixed(1)}deg) translateY(${hh.toFixed(1)}px) `;
    }
    og.style.transform = `translate3d(${(st.x + shake).toFixed(1)}px, ${(st.y - h + lift).toFixed(1)}px, 0)`;
    img.style.transform = `${spin}rotate(${tilt.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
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
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  draw();
  start();

  // tap → hop; 5 quick taps → mad for 5 s
  og.addEventListener('click', () => {
    if (st.action && st.action !== 'roll') return;
    const now = performance.now();
    st.taps = now - st.lastTap < 1500 ? st.taps + 1 : 1;
    st.lastTap = now;
    if (st.taps >= 5) {
      st.taps = 0; st.action = 'mad'; st.actionT = 5; st.sv += 5; st.rot = 0;
      setFace('mad');
      return;
    }
    if (reduced || st.action === 'roll') { st.sv += 4; return; }
    if (st.onGround) jump(1); else st.vy = Math.min(st.vy, -300);
  });

  // ---------- snacks ----------
  let snack = null, lifeTimer = 0, spawnTimer = 0;
  function schedule(sec) { clearTimeout(spawnTimer); spawnTimer = setTimeout(trySpawn, sec * 1000); }
  function canSpawn() {
    return !snack && !document.hidden && st.action !== 'eat' && !document.querySelector('dialog[open]');
  }
  function trySpawn() { canSpawn() ? spawn() : schedule(6); }
  // The outer box moves only with a GPU transform (no left/top, no CSS filter):
  // iPhone Safari leaves smeared trails when a filtered element is repositioned.
  function place(el, x, y) { el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; }
  function spawn(type) {
    if (snack) return;
    if (!SNACKS[type]) type = pickSnack();
    const def = SNACKS[type];
    const el = document.createElement('div');
    el.className = `snack ${type}`;
    el.dataset.type = type;
    el.title = '尾形にあげる？（ドラッグ）';
    el.innerHTML = `<div class="sn-anim"><img class="sn-shadow" src="${def.shadow}" alt="" draggable="false"><img class="sn-body" src="${def.src}" alt="${def.alt}" draggable="false"></div>`;
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    place(el, scrollX + rand(12, vw - 100), scrollY + rand(Math.min(80, vh * 0.15), vh - 90));
    document.body.appendChild(el);
    snack = el;
    armLife(25);
    makeDraggable(el);
  }
  function armLife(sec) {
    clearTimeout(lifeTimer);
    lifeTimer = setTimeout(() => removeSnack(true), sec * 1000);
  }
  function removeSnack(animated) {
    const el = snack; if (!el) return;
    snack = null; clearTimeout(lifeTimer);
    if (animated) { el.classList.add('bye'); setTimeout(() => el.remove(), 450); } else el.remove();
    schedule(rand(15, 40));
  }
  function makeDraggable(el) {
    let ox = 0, oy = 0, id = null, px = 0, py = 0, edgeRaf = 0;
    const follow = () => place(el, px - ox + scrollX, py - oy + scrollY);
    // holding the snack near the top/bottom edge scrolls the page, so it can be
    // carried up to Ogata from anywhere
    function edgeScroll() {
      const zone = Math.min(90, innerHeight * 0.14);
      let dy = 0;
      if (py < zone) dy = -(zone - py);
      else if (py > innerHeight - zone) dy = py - (innerHeight - zone);
      if (dy) { scrollBy(0, Math.round(dy * 0.35)); follow(); }
      edgeRaf = id === null ? 0 : requestAnimationFrame(edgeScroll);
    }
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId; el.setPointerCapture(id);
      const r = el.getBoundingClientRect();
      ox = e.clientX - r.left; oy = e.clientY - r.top; px = e.clientX; py = e.clientY;
      el.classList.add('dragging'); st.dragging = true;
      clearTimeout(lifeTimer);
      if (!edgeRaf) edgeRaf = requestAnimationFrame(edgeScroll);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      px = e.clientX; py = e.clientY;
      follow();
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; st.dragging = false;
      cancelAnimationFrame(edgeRaf); edgeRaf = 0;
      el.classList.remove('dragging');
      const s = el.getBoundingClientRect(), o = og.getBoundingClientRect();
      const cx = s.left + s.width / 2, cy = s.top + s.height / 2, pad = 16;
      if (st.action !== 'eat' && cx > o.left - pad && cx < o.right + pad && cy > o.top - pad && cy < o.bottom + pad) feed(el, o);
      else armLife(15);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  function feed(el, o) {
    snack = null; clearTimeout(lifeTimer);
    const type = el.dataset.type;
    if (SNACKS[type].wear) {
      // put it on like a hat: float to the top of his head, no munching
      el.classList.add('wear');
      el.style.transition = 'transform .25s ease-out, opacity .25s .1s';
      place(el, o.left + o.width / 2 - el.offsetWidth / 2 + scrollX, o.top - el.offsetHeight * 0.3 + scrollY);
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 380);
      st.action = null; st.rot = 0; st.sv += 4;
      setMood(SNACKS[type].mood);
      schedule(rand(22, 45));
      return;
    }
    el.classList.add('gulp');
    el.style.transition = 'transform .2s ease-in, opacity .2s';
    place(el, o.left + o.width / 2 - el.offsetWidth / 2 + scrollX, o.top + o.height * 0.62 - el.offsetHeight / 2 + scrollY);
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
    // munch where he is (a snack calms him down if he was mad)
    st.food = type;
    st.action = 'eat'; st.actionT = 3; st.munchT = 0; st.munchOn = false; st.rot = 0;
    if (!st.onGround) st.vy = Math.max(st.vy, 200);
    schedule(rand(22, 45));
  }

  schedule(rand(6, 12));
  // handy for testing: kyosaOgata.spawn('anko')
  window.kyosaOgata = { spawn: (type) => { removeSnack(false); spawn(type); }, roll: () => { if (!st.action && st.onGround) startRoll(); }, state: st };
})();
