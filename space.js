/* ============================================================
   SPACE HERO — realistic starfield + stickers floating like in water
   ============================================================ */
const Space = (() => {
  let cv, ctx, sec, W = 0, H = 0, DPR = 1, raf = 0, last = 0, T = 0, bg, ro, io, visible = true, small = false;
  let stars = [], stickers = [], ripples = [], sprites = [], meteor = null;
  const M = 60; // parallax margin
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, lx: 0, ly: 0, inside: false, drag: null, ox: 0, oy: 0, lastRip: { x: 0, y: 0 } };
  const par = { x: 0, y: 0 };
  const cache = {};
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.15;

  function starRGB() {
    const r = Math.random();
    if (r < .13) return "165,190,255";
    if (r < .58) return "236,241,255";
    if (r < .82) return "255,244,226";
    if (r < .95) return "255,214,168";
    return "255,178,138";
  }
  function band() {
    const BW = W + M * 2, BH = H + M * 2;
    const ax = -BW * .1, ay = BH * .98, bx = BW * 1.1, by = BH * .02;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    return { BW, BH, ax, ay, dx, dy, nx: -dy / len, ny: dx / len };
  }
  function buildBg() {
    const b = band();
    bg = document.createElement("canvas");
    bg.width = Math.round(b.BW * DPR); bg.height = Math.round(b.BH * DPR);
    const g = bg.getContext("2d"); g.scale(DPR, DPR);
    const sky = g.createLinearGradient(0, 0, b.BW, b.BH);
    sky.addColorStop(0, "#020309"); sky.addColorStop(.55, "#060b19"); sky.addColorStop(1, "#02030a");
    g.fillStyle = sky; g.fillRect(0, 0, b.BW, b.BH);
    const sc = Math.max(.5, Math.min(1.4, b.BW / 1400));
    g.globalCompositeOperation = "lighter";
    // Milky Way glow
    for (let i = 0; i < 320; i++) {
      const u = Math.random(), off = gauss() * b.BH * .11;
      const x = b.ax + b.dx * u + b.nx * off, y = b.ay + b.dy * u + b.ny * off;
      const r = rnd(40, 170) * sc, core = Math.exp(-(off * off) / (2 * Math.pow(b.BH * .06, 2)));
      const col = Math.random() < .55 ? "255,226,192" : "150,172,255";
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${.018 + core * .05})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // nebulae (brand lime kept subtle)
    [[.15, .28, "105,58,170", .17], [.85, .72, "38,118,170", .13], [.62, .16, "174,211,73", .06], [.32, .86, "196,66,120", .08]].forEach(([fx, fy, c, a]) => {
      const x = b.BW * fx, y = b.BH * fy, r = Math.max(b.BW, b.BH) * rnd(.24, .38);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.45, `rgba(${c},${a * .35})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, b.BW, b.BH);
    });
    // dark dust lanes
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 90; i++) {
      const u = Math.random(), off = gauss() * b.BH * .035;
      const x = b.ax + b.dx * u + b.nx * off, y = b.ay + b.dy * u + b.ny * off, r = rnd(18, 80) * sc;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(2,3,9,.42)"); gr.addColorStop(1, "rgba(2,3,9,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // faint star field, denser along the band
    g.globalCompositeOperation = "lighter";
    const N = Math.round(b.BW * b.BH / 300);
    for (let i = 0; i < N; i++) {
      let x, y;
      if (Math.random() < .5) { const u = Math.random(), off = gauss() * b.BH * .1; x = b.ax + b.dx * u + b.nx * off; y = b.ay + b.dy * u + b.ny * off; }
      else { x = Math.random() * b.BW; y = Math.random() * b.BH; }
      const k = Math.pow(Math.random(), 3.4);
      g.fillStyle = `rgba(${starRGB()},${.22 + k * .78})`;
      g.beginPath(); g.arc(x, y, .3 + k * 1.05, 0, 7); g.fill();
    }
  }
  function sprite(rgb) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.1, `rgba(${rgb},.95)`); gr.addColorStop(.3, `rgba(${rgb},.2)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }
  function buildStars() {
    sprites = ["165,190,255", "238,243,255", "255,238,214", "255,208,160"].map(sprite);
    const n = Math.round(W * H / 8500) + 40;
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H, s: rnd(4, 10) * (Math.random() < .07 ? 2.1 : 1),
      sp: Math.floor(Math.random() * 4), ph: Math.random() * 7, f: rnd(.5, 2.4), spike: Math.random() < .05, z: rnd(.35, 1)
    }));
  }
  function img(src) { if (!cache[src]) { const i = new Image(); i.decoding = "async"; i.src = src; cache[src] = i; } return cache[src]; }
  function spawn() {
    // start outside the headline island
    for (let k = 0; k < 30; k++) {
      const x = rnd(.04, .96) * W, y = rnd(.06, .94) * H;
      const rx = small ? W * .5 : Math.min(W * .34, 520), ry = small ? H * .26 : H * .3;
      if (Math.hypot((x - W / 2) / rx, (y - H * .5) / ry) > 1.05) return { x, y };
    }
    return { x: rnd(.04, .96) * W, y: rnd(.06, .2) * H };
  }
  function buildStickers() {
    const list = flyList();
    const count = small ? 8 : Math.min(list.length, Math.max(12, Math.round(W / 70)));
    const base = small ? 58 : Math.max(86, Math.min(132, W / 12));
    stickers = list.slice(0, count).map(src => ({
      img: img(src), ...spawn(),
      vx: rnd(-.3, .3), vy: rnd(-.25, .25), r: rnd(-.45, .45), vr: rnd(-.002, .002),
      size: base * rnd(.75, 1.25), ph: Math.random() * 7, wob: 0, tilt: 0
    }));
  }
  function resize() {
    const r = sec.getBoundingClientRect();
    const nw = Math.max(320, r.width), nh = Math.max(320, r.height);
    if (Math.abs(nw - W) < 2 && Math.abs(nh - H) < 2 && bg) return;
    const sx = W ? nw / W : 1, sy = H ? nh / H : 1;
    W = nw; H = nh; small = W < 700;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    buildBg(); buildStars();
    if (!stickers.length) buildStickers(); else stickers.forEach(s => { s.x *= sx; s.y *= sy; });
    if (reduce()) draw();
  }
  const ripple = (x, y, amp) => { ripples.push({ x, y, r: 0, amp, life: 1 }); if (ripples.length > 16) ripples.shift(); };
  function hit(x, y) {
    for (let i = stickers.length - 1; i >= 0; i--) { const s = stickers[i]; if (Math.hypot(x - s.x, y - s.y) < s.size * .48) return s; }
    return null;
  }
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function onMove(e) {
    const [x, y] = loc(e);
    if (ptr.inside) { ptr.vx = ptr.vx * .6 + (x - ptr.x) * .4; ptr.vy = ptr.vy * .6 + (y - ptr.y) * .4; }
    ptr.x = x; ptr.y = y; ptr.inside = true;
    if (ptr.drag) {
      const s = ptr.drag; s.x = x - ptr.ox; s.y = y - ptr.oy; s.vx = ptr.vx; s.vy = ptr.vy;
    } else if (e.pointerType === "mouse") sec.style.cursor = hit(x, y) ? "grab" : "";
    const sp = Math.hypot(ptr.vx, ptr.vy);
    if (Math.hypot(x - ptr.lastRip.x, y - ptr.lastRip.y) > 70 && sp > 2) {
      ripple(x, y, Math.min(1, sp / 22) * .55); ptr.lastRip = { x, y };
    }
  }
  function onDown(e) {
    const [x, y] = loc(e); ptr.x = x; ptr.y = y; ptr.inside = true; ptr.vx = ptr.vy = 0;
    const s = hit(x, y);
    if (s) {
      ptr.drag = s; ptr.ox = x - s.x; ptr.oy = y - s.y;
      stickers.splice(stickers.indexOf(s), 1); stickers.push(s); // bring to front
      sec.style.cursor = "grabbing";
      try { sec.setPointerCapture(e.pointerId); } catch {}
    }
    ripple(x, y, s ? .7 : 1.25);
  }
  function onUp(e) {
    if (ptr.drag) { ptr.drag.vr += ptr.vx * .002; ripple(ptr.drag.x, ptr.drag.y, .6); }
    ptr.drag = null; sec.style.cursor = "";
    try { sec.releasePointerCapture(e.pointerId); } catch {}
  }
  function onLeave() { if (!ptr.drag) { ptr.inside = false; ptr.x = ptr.y = -9999; } }

  function step(dt) {
    T += dt / 60;
    const R = small ? 120 : 180;
    for (const s of stickers) {
      if (s !== ptr.drag) {
        // slow current in the "water"
        s.vx += Math.sin(s.y * .004 + T * .35 + s.ph) * .0045 * dt;
        s.vy += Math.cos(s.x * .004 + T * .28 + s.ph) * .0045 * dt;
        // stirring by the pointer
        if (ptr.inside) {
          const dx = s.x - ptr.x, dy = s.y - ptr.y, d = Math.hypot(dx, dy) || 1;
          if (d < R) {
            const f = 1 - d / R;
            s.vx += (ptr.vx * .05 * f * f + dx / d * .22 * f) * dt;
            s.vy += (ptr.vy * .05 * f * f + dy / d * .22 * f) * dt;
            s.vr += (ptr.vx * dy - ptr.vy * dx) / (R * R) * .018 * f;
          }
        }
        // keep the headline readable: a soft "island" in the middle pushes stickers aside
        if (s !== ptr.drag) {
          const cx = W / 2, cy = H * .46, rx = small ? W * .5 : Math.min(W * .36, 560), ry = small ? H * .3 : H * .3;
          const ex = (s.x - cx) / rx, ey = (s.y - cy) / ry, e = Math.hypot(ex, ey);
          if (e < 1) { const f = (1 - e) * (small ? .3 : .16) * dt, n = e || .001; s.vx += ex / n * f; s.vy += ey / n * f * (rx / ry); }
        }
        // ripple fronts push like waves
        for (const rp of ripples) {
          const dx = s.x - rp.x, dy = s.y - rp.y, d = Math.hypot(dx, dy) || 1, bnd = Math.abs(d - rp.r);
          if (bnd < 42) { const k = (1 - bnd / 42) * rp.amp * rp.life * .32 * dt; s.vx += dx / d * k; s.vy += dy / d * k; s.wob = Math.min(1.5, s.wob + k * .5); }
        }
        const drag = Math.pow(.984, dt);
        s.vx *= drag; s.vy *= drag; s.vr *= Math.pow(.97, dt);
        const sp = Math.hypot(s.vx, s.vy); if (sp > 14) { s.vx *= 14 / sp; s.vy *= 14 / sp; }
        s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
        const m = s.size * .38;
        if (s.x < m) { s.x = m; s.vx = Math.abs(s.vx) * .6; } else if (s.x > W - m) { s.x = W - m; s.vx = -Math.abs(s.vx) * .6; }
        if (s.y < m) { s.y = m; s.vy = Math.abs(s.vy) * .6; } else if (s.y > H - m) { s.y = H - m; s.vy = -Math.abs(s.vy) * .6; }
      }
      s.wob *= Math.pow(.95, dt);
      s.tilt += (Math.max(-1, Math.min(1, s.vx * .06)) - s.tilt) * .08 * dt;
    }
    // soft collisions — stickers bump like floating objects
    for (let i = 0; i < stickers.length; i++) for (let j = i + 1; j < stickers.length; j++) {
      const a = stickers[i], b = stickers[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = (a.size + b.size) * .4;
      if (d < min) {
        const p = (min - d) / min * .5, nx = dx / d, ny = dy / d;
        if (a !== ptr.drag) { a.vx -= nx * p; a.vy -= ny * p; }
        if (b !== ptr.drag) { b.vx += nx * p; b.vy += ny * p; }
      }
    }
    for (const rp of ripples) { rp.r += 4.4 * dt; rp.life -= .011 * dt; }
    ripples = ripples.filter(r => r.life > 0);
    ptr.vx *= .9; ptr.vy *= .9;
    // occasional meteor
    if (!meteor && Math.random() < .0025 * dt) meteor = { x: rnd(.2, 1) * W, y: rnd(0, .4) * H, vx: -rnd(9, 14), vy: rnd(3, 6), life: 1 };
    if (meteor) { meteor.x += meteor.vx * dt; meteor.y += meteor.vy * dt; meteor.life -= .02 * dt; if (meteor.life <= 0) meteor = null; }
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const tx = ptr.inside ? ptr.x / W - .5 : 0, ty = ptr.inside ? ptr.y / H - .5 : 0;
    par.x += (tx - par.x) * .04; par.y += (ty - par.y) * .04;
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.drawImage(bg, -M - par.x * 30, -M - par.y * 30, W + M * 2, H + M * 2);
    // twinkling stars, bent by passing ripples like light through water
    ctx.globalCompositeOperation = "lighter";
    for (const st of stars) {
      let x = st.x - par.x * 55 * st.z, y = st.y - par.y * 55 * st.z;
      for (const rp of ripples) {
        const dx = x - rp.x, dy = y - rp.y, d = Math.hypot(dx, dy) || 1, bnd = d - rp.r;
        if (Math.abs(bnd) < 34) { const k = Math.sin(bnd / 34 * Math.PI) * rp.amp * rp.life * 7; x += dx / d * k; y += dy / d * k; }
      }
      const a = .5 + .5 * Math.sin(T * st.f * 2 + st.ph), sz = st.s * (.75 + .25 * a);
      ctx.globalAlpha = .35 + a * .65;
      ctx.drawImage(sprites[st.sp], x - sz / 2, y - sz / 2, sz, sz);
      if (st.spike) {
        ctx.globalAlpha = .25 + a * .35; ctx.fillStyle = "#e6eeff";
        const L = sz * 1.9; ctx.fillRect(x - L, y - .4, L * 2, .8); ctx.fillRect(x - .4, y - L, .8, L * 2);
      }
    }
    // ripple rings
    for (const rp of ripples) {
      const a = Math.min(1, rp.amp) * rp.life;
      ctx.globalAlpha = 1; ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(190,224,255,${.22 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(174,211,73,${.14 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * .78, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(190,224,255,${.08 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * .58, 0, 7); ctx.stroke();
    }
    if (meteor) {
      const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9);
      g.addColorStop(0, `rgba(255,255,255,${meteor.life})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9); ctx.stroke();
    }
    // stickers
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    for (const s of stickers) {
      const im = s.img; if (!im.complete || !im.naturalWidth) continue;
      const bob = Math.sin(T * 1.1 + s.ph) * 5, held = s === ptr.drag;
      const k = s.size / Math.max(im.naturalWidth, im.naturalHeight) * (held ? 1.08 : 1);
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      ctx.save();
      ctx.translate(s.x - par.x * 10, s.y + bob - par.y * 10);
      ctx.rotate(s.r + Math.sin(T * .8 + s.ph) * .06 + s.wob * Math.sin(T * 9 + s.ph) * .07);
      ctx.scale(1 - Math.abs(s.tilt) * .16, 1 + s.wob * .04);
      if (!small) { ctx.shadowColor = held ? "rgba(174,211,73,.45)" : "rgba(0,0,0,.6)"; ctx.shadowBlur = held ? 34 : 20; ctx.shadowOffsetY = held ? 16 : 10; }
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min(3, (now - (last || now)) / 16.667 || 1); last = now;
    step(dt); draw();
  }
  function start() {
    stop();
    sec = document.getElementById("space"); cv = document.getElementById("spaceCanvas");
    if (!sec || !cv) return;
    ctx = cv.getContext("2d"); W = H = 0; bg = null; stickers = []; ripples = []; T = 0;
    resize();
    sec.addEventListener("pointermove", onMove);
    sec.addEventListener("pointerdown", onDown);
    sec.addEventListener("pointerup", onUp);
    sec.addEventListener("pointercancel", onUp);
    sec.addEventListener("pointerleave", onLeave);
    ro = new ResizeObserver(() => resize()); ro.observe(sec);
    io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(sec);
    if (reduce()) {
      // still image; wait for sticker images, then draw once
      Promise.all(stickers.map(s => s.img.decode ? s.img.decode().catch(() => {}) : null)).then(draw);
      draw();
    } else { last = 0; raf = requestAnimationFrame(loop); }
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (ro) ro.disconnect(); if (io) io.disconnect(); ro = io = null;
    ptr.drag = null; ptr.inside = false;
  }
  return { start, stop };
})();

