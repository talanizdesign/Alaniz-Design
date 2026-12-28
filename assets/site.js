/* Alaniz Design — shared behaviour: reactive dot fields, header, menu, reveals */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const C = { calm:'#65A0FE', delight:'#FF9E7D', trust:'#72B172', indiff:'#D6CFC7', pale:'#B2D4FF', ink:'#211F1C' };

  /* Reactive dot field: dots part around the pointer; a slow "ghost" visitor keeps it alive when idle */
  class Field {
    constructor(canvas, build, opts = {}) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.build = build;
      this.radius = opts.radius || 140; this.push = opts.push || 34; this.ghost = opts.ghost !== false;
      this.host = opts.host || canvas.parentElement;
      this.mx = -9999; this.my = -9999; this.active = false; this.t = Math.random() * 100; this.visible = false;
      this.resize();
      this.host.addEventListener('pointermove', e => { const r = this.cv.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; this.active = true; });
      this.host.addEventListener('pointerleave', () => { this.active = false; });
      new IntersectionObserver(es => es.forEach(e => this.visible = e.isIntersecting)).observe(this.cv);
    }
    resize() {
      const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR); this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      this.pts = this.build(this.w, this.h, this.cv).map(p => ({ ...p, ox: p.x, oy: p.y, s: 1 }));
      this.draw(true);
    }
    draw(snap) {
      const { ctx } = this; ctx.clearRect(0, 0, this.w, this.h);
      let ax = this.mx, ay = this.my;
      if (!this.active) {
        if (this.ghost && !reduce) { ax = this.w * (.5 + .36 * Math.sin(this.t * .23)); ay = this.h * (.42 + .22 * Math.sin(this.t * .31 + 1)); }
        else { ax = ay = -9999; }
      }
      const R = this.radius, P = this.push;
      for (const d of this.pts) {
        let tx = d.ox, ty = d.oy, s = 1;
        const dx = d.ox - ax, dy = d.oy - ay, dist = Math.hypot(dx, dy);
        if (dist < R && dist > .01) { const f = (R - dist) / R; tx += dx / dist * f * P; ty += dy / dist * f * P; s = 1 + f * 1.6; }
        if (snap || reduce) { d.x = tx; d.y = ty; d.s = s; } else { d.x += (tx - d.x) * .1; d.y += (ty - d.y) * .1; d.s += (s - d.s) * .15; }
        ctx.globalAlpha = d.a ?? 1; ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * d.s, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    tick(dt) { if (!this.visible || reduce) return; this.t += dt; this.draw(false); }
  }

  const noise = (x, y) => Math.sin(x * .0062) + Math.cos(y * .011 + x * .002) + Math.sin((x + y) * .0041);
  const pick = n => { const v = (n + 3) / 6;
    if (v < .28) return C.indiff; if (v < .42) return C.calm; if (v < .5) return C.pale; if (v < .64) return C.delight; if (v < .74) return C.indiff; return C.trust; };
  const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647; // stable pseudo-random

  // widest rendered line of a (possibly wrapped) element
  function textRight(el) { const range = document.createRange(); range.selectNodeContents(el);
    const rects = [...range.getClientRects()]; return rects.length ? Math.max(...rects.map(r => r.right)) : el.getBoundingClientRect().right; }

  /* Hero fields: one shared grid, a different motif per page (data-motif).
     feelings (home) · three (services) · index (work) · one (about) · meet (contact) */
  const motifs = {
    // every dot a feeling
    feelings: (x, y, u, v, Q) => { const c = pick(noise(x + Q.off, y + Q.off * .6)); return { c, r: (c === C.indiff ? 1.8 : 2.2) + Q.rnd() * 1.3 }; },
    // three services side by side, each rising in its own colour
    three: (x, y, u, v, Q) => { const col = Math.min(2, Math.floor(u * 3)), lu = u * 3 - col;
      if (lu > .9) return null;
      const line = .5 - .38 * Math.sin(lu * Math.PI) * (.75 + .25 * Math.sin(col * 2.1 + lu * 5)), on = v > line;
      return { c: on ? [C.calm, C.trust, C.delight][col] : C.indiff, r: on ? 1.5 + (v - line) * 2 : 1.1 }; },
    // a quiet blueprint grid with four bright projects on it
    index: (x, y, u, v, Q) => { const P = [[.13,.5,C.calm],[.38,.36,C.trust],[.63,.6,C.delight],[.87,.4,C.calm]], R = Math.min(Q.W * .09, Q.H * .4);
      for (const [pu, pv, c] of P) { const d = Math.hypot(Q.m + pu * Q.W - x, Q.top + pv * Q.H - y);
        if (d < R) return { c, r: 3.6 - d / R * 1.4 }; if (d < R + 14) return null; }
      return { c: C.indiff, r: 1.7 }; },
    // one person among many: a warm presence in a quiet field
    one: (x, y, u, v, Q) => { const d = Math.hypot((u - .74) * Q.W, (v - .6) * Q.H) / (Q.H * 1.15), t = 1 - d;
      if (t <= 0) return { c: C.indiff, r: 1.7 };
      return { c: t > .12 ? C.delight : C.indiff, r: 1.8 + t * 3 }; },
    // emotion: soft rings blooming from one point, warm at the centre
    bloom: (x, y, u, v, Q) => { const d = Math.hypot((u - .74) * Q.W, (v - .5) * Q.H) / (Q.W * .3), ring = .5 + .5 * Math.cos(d * 38);
      if (d > 1) return { c: C.indiff, r: 1.6 };
      const t = (1 - d) * (.45 + .55 * ring);
      return t > .3 ? { c: C.delight, r: 1.4 + t * 2.8 } : { c: C.indiff, r: 1.6 }; },
    // two sides reaching toward each other; where they meet, a conversation
    meet: (x, y, u, v, Q) => { const mid = .5 + .07 * Math.sin(v * 6.5), d = Math.abs(u - mid);
      if (d < .04) return { c: C.trust, r: 3.4 };
      const k = Math.pow(1 - d * 2, 1.6);
      return { c: k < .25 ? C.indiff : u < mid ? C.calm : C.delight, r: 1.7 + k * 2.4 }; },
  };
  const heroBuild = (w, h, cv) => {
    const sec = cv.closest('.hero'), small = w < 720, dense = cv.dataset.motif === 'three', g = dense ? (small ? 9 : 11) : (small ? 17 : 22), m = small ? 24 : 40; // services: a finer, fuller field
    const sr = sec.getBoundingClientRect(), block = sec.querySelector('.bottom').getBoundingClientRect();
    const cols = sec.querySelector('.cols'), top = cols ? cols.getBoundingClientRect().bottom - sr.top + (small ? 18 : 26) : (small ? 96 : 112), bottom = block.top - sr.top - (small ? 20 : 36);
    const motif = motifs[cv.dataset.motif] || motifs.feelings;
    const Q = { off: +(cv.dataset.seed || 0), rnd: rand(11), m, top, W: w - 2 * m, H: Math.max(1, bottom - top) };
    const pts = [];
    for (let y = top; y < bottom; y += g) for (let x = m + 3; x < w - m; x += g) {
      const p = motif(x, y, (x - m) / Q.W, (y - top) / Q.H, Q); if (p) pts.push({ x, y, ...p });
    }
    return pts;
  };

  /* Closing contact field: dots everywhere except around elements marked data-keepclear */
  const contactBuild = (w, h, cv) => {
    const sec = cv.closest('section'), sr = sec.getBoundingClientRect(), g = 22, m = w < 720 ? 24 : 40;
    const boxes = [...sec.querySelectorAll('[data-keepclear]')].map(el => { const r = el.getBoundingClientRect();
      const right = el.tagName === 'H2' ? textRight(el) : r.right;
      return [r.left - sr.left - 24, r.top - sr.top - 24, right - sr.left + 32, r.bottom - sr.top + 24]; });
    const pts = [];
    for (let y = 30; y < h - 20; y += g) for (let x = m; x < w - m; x += g) {
      if (boxes.some(([l, t, r, b]) => x > l && x < r && y > t && y < b)) continue;
      pts.push({ x, y, c: pick(noise(x + 500, y + 300)), r: 1.6 + Math.random() * 1.1, a: .6 });
    }
    return pts; };

  /* Visuals for projects and services, each drawn from dots */
  const patterns = {
    rings(w, h) { const pts = [], cx = w / 2, cy = h / 2, maxR = Math.min(w, h) * .42;
      for (let r = 14; r < maxR; r += 15) { const n = Math.round(2 * Math.PI * r / 13);
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, accent = (i * 7 + r) % 23 === 0;
          pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, c: accent ? (r % 2 ? C.delight : C.trust) : (r / maxR < .55 ? C.calm : C.pale), r: 2.1 }); } }
      return pts; },
    modules(w, h) { const pts = [], g = 12, u = Math.min(w / 11.6, h / 9.8);
      const blocks = [[0,0,4.2,1.6,C.trust],[5,0,4,1.6,C.indiff],[0,2.4,2.6,2.6,C.indiff],[3.4,2.4,2.6,2.6,C.trust],[6.8,2.4,2.2,2.6,C.indiff],[0,5.8,9,1.3,C.trust]];
      const ox = (w - 9 * u) / 2, oy = (h - 7.1 * u) / 2;
      blocks.forEach(([bx, by, bw, bh, c]) => { for (let y = by * u + 4; y < (by + bh) * u; y += g) for (let x = bx * u + 4; x < (bx + bw) * u; x += g) pts.push({ x: ox + x, y: oy + y, c, r: c === C.indiff ? 2.2 : 2.6 }); });
      return pts; },
    gauge(w, h) { const pts = [], cx = w / 2, cy = h * .74, maxR = Math.min(w * .42, h * .62);
      for (let r = maxR * .45; r < maxR; r += 14) { const n = Math.round(Math.PI * r / 12);
        for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI + t * Math.PI;
          pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, c: t < .68 ? C.delight : C.indiff, r: 2.1 }); } }
      const a = Math.PI + .68 * Math.PI;
      for (let i = 0; i < 9; i++) { const r = maxR * .06 + i * maxR * .045; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, c: C.ink, r: 2 }); }
      return pts; },
    network(w, h) { const pts = [], seed = [[.16,.34],[.32,.7],[.5,.26],[.62,.6],[.82,.36],[.78,.78],[.3,.16]];
      const N = seed.map(([x, y]) => [x * w, y * h]), links = [[0,1],[0,2],[1,3],[2,3],[2,4],[3,4],[3,5],[4,5],[0,6],[6,2]];
      links.forEach(([a, b]) => { const [x1, y1] = N[a], [x2, y2] = N[b], n = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 12);
        for (let i = 1; i < n; i++) pts.push({ x: x1 + (x2 - x1) * i / n, y: y1 + (y2 - y1) * i / n, c: C.pale, r: 1.6 }); });
      N.forEach(([x, y], i) => { const c = i === 3 ? C.delight : C.calm;
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; pts.push({ x: x + Math.cos(a) * 13, y: y + Math.sin(a) * 13, c, r: 1.9 }); }
        pts.push({ x, y, c, r: 4 }); });
      return pts; },
    // idea → product: scattered dots on the left settle into a clean grid on the right
    build(w, h) { const pts = [], g = 16, rnd = rand(7);
      for (let y = h * .16; y < h * .86; y += g) for (let x = w * .08; x < w * .92; x += g) {
        const t = (x - w * .08) / (w * .84), j = (1 - t) * (1 - t) * 26;
        pts.push({ x: x + (rnd() - .5) * j * 2, y: y + (rnd() - .5) * j * 2, c: t > .55 ? C.calm : (rnd() < .5 ? C.pale : C.indiff), r: 1.6 + t * 1.2 }); }
      return pts; },
    // foundations: stacked layers of different reach
    layers(w, h) { const pts = [], g = 13, rows = [[.12,.88,C.trust],[.12,.7,C.indiff],[.12,.8,C.trust],[.12,.56,C.indiff],[.12,.88,C.trust]];
      rows.forEach(([a, b, c], i) => { const y0 = h * (.18 + i * .14);
        for (let y = y0; y < y0 + h * .08; y += g) for (let x = w * a; x < w * b; x += g) pts.push({ x, y, c, r: c === C.trust ? 2.4 : 2 }); });
      return pts; },
    // feeling: a pulse radiating from a centre, warm to cool
    pulse(w, h) { const pts = [], cx = w * .5, cy = h * .5, maxR = Math.min(w, h) * .46;
      for (let r = 8; r < maxR; r += 13) { const n = Math.max(6, Math.round(2 * Math.PI * r / 14)), t = r / maxR;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r * .02;
          pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * .78, c: t < .45 ? C.delight : t < .7 ? C.indiff : C.pale, r: 2.6 - t * 1.1 }); } }
      return pts; },
    portrait(w, h) { const pts = [], g = 14, cx = w / 2;
      for (let y = 10; y < h; y += g) for (let x = 10; x < w; x += g) {
        const head = Math.hypot((x - cx) / (w * .2), (y - h * .36) / (h * .19)) < 1;
        const body = y > h * .6 && Math.abs(x - cx) < w * (.16 + (y - h * .6) / h * .95);
        const inside = head || body;
        pts.push({ x, y, c: inside ? C.delight : C.indiff, r: inside ? 2.3 : 1.4, a: inside ? 1 : .7 }); }
      return pts; }
  };

  /* Services: a living current of dots behind each service. The text sits in calm water (dots fade behind it).
     Where the cursor passes, each service's current behaves in its own way:
     lanes (Product) settle into order · network (AI-Native) links into a system · swirl (Emotion) turns and warms */
  class Current {
    constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.kind = cv.dataset.current; this.sec = cv.parentElement;
      this.col = { lanes: C.calm, network: C.trust, swirl: C.delight }[this.kind] || C.calm;
      this.mx = this.my = -1e4; this.active = false; this.t = Math.random() * 10; this.visible = false;
      this.mvx = 0; this.mvy = 0; this.dir = 1;
      this.sec.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (this.active) { this.mvx += ((x - this.mx) * 60 - this.mvx) * .25; this.mvy += ((y - this.my) * 60 - this.mvy) * .25; }
        this.mx = x; this.my = y; this.active = true; });
      this.sec.addEventListener('pointerleave', () => this.active = false);
      new IntersectionObserver(es => es.forEach(e => this.visible = e.isIntersecting)).observe(cv);
      this.resize(); }
    resize() { const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(r.width * DPR); this.cv.height = Math.round(r.height * DPR); this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = Math.round(this.w * this.h / (this.w < 720 ? 700 : 560)), rnd = rand(this.kind.length * 131 + 7);
      this.p = Array.from({ length: n }, () => ({ x: rnd() * this.w, y: rnd() * this.h, e: 0 }));
      this.keep = [...this.sec.querySelectorAll('[data-keep]')].map(el => { const q = el.getBoundingClientRect(); return [q.left - r.left - 8, q.top - r.top - 8, q.right - r.left + 8, q.bottom - r.top + 8]; });
      this.draw(0); }
    tick(dt) { if (!this.visible) return; this.t += dt; this.draw(dt); }
    draw(dt) {
      const { ctx } = this, t = this.t, k = this.kind, sp = 26, R = 230;
      let ax = this.mx, ay = this.my;
      if (!this.active) { if (reduce) ax = ay = -1e4; else { ax = this.w * (.5 + .34 * Math.sin(t * .23)); ay = this.h * (.55 + .24 * Math.sin(t * .31 + 1)); } }
      ctx.clearRect(0, 0, this.w, this.h);
      this.mvx *= .92; this.mvy *= .92; if (Math.abs(this.mvx) > 40) this.dir = Math.sign(this.mvx);
      const mvx = Math.max(-500, Math.min(500, this.active ? this.mvx : 0)), mvy = Math.max(-500, Math.min(500, this.active ? this.mvy : 0));
      const hot = [];
      for (const p of this.p) {
        const a = (Math.sin(p.x * .0032 + t * .12) + Math.cos(p.y * .0041 - t * .1) + Math.sin((p.x - p.y) * .0019 + t * .07)) * 1.15;
        let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
        const dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy);
        p.e = d < R ? p.e + (1 - p.e) * .08 : p.e * (k === 'network' ? .993 : .988);
        if (p.e > .01) {
          if (k === 'lanes') { const lane = Math.round(p.y / 13) * 13; vx = vx * (1 - p.e) + (sp * 2.4 * this.dir + mvx * .5) * p.e; vy = vy * (1 - p.e) * (1 - p.e) + (lane - p.y) * 7 * p.e; }
          else if (k === 'swirl' && d > 1) { const s2 = sp * 2.2 * p.e; vx = vx * (1 - p.e) - dy / d * s2 - dx / d * 6 * p.e; vy = vy * (1 - p.e) + dx / d * s2 - dy / d * 6 * p.e; }
          else if (k === 'network') { vx *= 1 - p.e * .85; vy *= 1 - p.e * .85; }
        }
        if (!reduce) { p.x += vx * dt; p.y += vy * dt;
          if (d < 70 && d > .1) { const f = (70 - d) / 70; p.x += dx / d * f * 3.2 + mvx * f * .012; p.y += dy / d * f * 3.2 + mvy * f * .012; } } // the dots make way for the cursor
        if (p.x < -4) p.x = this.w + 4; else if (p.x > this.w + 4) p.x = -4;
        if (p.y < -4) p.y = this.h + 4; else if (p.y > this.h + 4) p.y = -4;
        let fade = 1;
        for (const [l, tp, r, b] of this.keep) { const ex = Math.max(l - p.x, 0, p.x - r), ey = Math.max(tp - p.y, 0, p.y - b); fade = Math.min(fade, Math.min(1, Math.hypot(ex, ey) / 40)); }
        p.f = fade; if (fade <= 0) continue;
        if (k === 'network' && p.e > .2) hot.push(p);
        ctx.globalAlpha = fade; ctx.fillStyle = p.e > .03 ? mix(C.indiff, this.col, Math.min(1, p.e * 1.3)) : C.indiff;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + p.e * 1.3, 0, 6.2832); ctx.fill();
      }
      if (hot.length) { ctx.lineWidth = 1; const L = 34;
        for (let i = 0; i < hot.length && i < 420; i++) { const a = hot[i];
          for (let j = i + 1; j < hot.length && j < 420; j++) { const b = hot[j], dd = Math.hypot(a.x - b.x, a.y - b.y); if (dd > L) continue;
            ctx.globalAlpha = Math.min(a.f, b.f) * Math.min(a.e, b.e) * (1 - dd / L) * .9; ctx.strokeStyle = C.trust;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } } }
      ctx.globalAlpha = 1;
    }
  }

  /* Services bands: one dot field per service, each reacting to the cursor in its own way.
     order (Product): messy dots snap into a clean grid · network (AI-Native): a growing, connected system
     ripple (Emotion): feelings spread outward and warm the field */
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hexRGB(a), B = hexRGB(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; };
  const TRUST_PALE = '#C7D9C7';
  class Band {
    constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.kind = cv.dataset.band; this.host = cv.parentElement;
      this.mx = -1e4; this.my = -1e4; this.active = false; this.t = Math.random() * 9; this.waves = []; this.lastWave = 0; this.visible = false;
      this.host.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; this.active = true; });
      this.host.addEventListener('pointerleave', () => this.active = false);
      this.host.addEventListener('pointerdown', () => { if (this.kind === 'ripple') this.waves.push({ x: this.mx, y: this.my, r: 0 }); });
      new IntersectionObserver(es => es.forEach(e => this.visible = e.isIntersecting)).observe(cv);
      this.resize(); }
    resize() { const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(r.width * DPR); this.cv.height = Math.round(r.height * DPR); this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const g = this.w < 720 ? 20 : 24, rnd = rand(this.kind.length * 77 + 1), j = this.kind === 'order' ? 9 : this.kind === 'network' ? 2 : 0, pts = [];
      this.cols = 0;
      for (let y = g; y < this.h - g / 2; y += g) { let c = 0; for (let x = g; x < this.w - g / 2; x += g) { c++;
        pts.push({ gx: x, gy: y, bx: x + (rnd() - .5) * j * 2, by: y + (rnd() - .5) * j * 2, x, y, e: 0 }); } this.cols = c; }
      this.pts = pts; this.draw(0); }
    tick(dt) { if (!this.visible) return; this.t += dt; this.draw(dt); }
    draw(dt) {
      let ax = this.mx, ay = this.my;
      if (!this.active) { if (reduce) { ax = ay = -1e4; } else { ax = this.w * (.5 + .4 * Math.sin(this.t * .3)); ay = this.h * (.45 + .3 * Math.sin(this.t * .41 + 1)); } }
      const { ctx } = this, k = this.kind; ctx.clearRect(0, 0, this.w, this.h);
      const R = k === 'order' ? 180 : k === 'network' ? 150 : 0;
      if (k === 'ripple' && !reduce && this.t - this.lastWave > .7) { this.waves.push({ x: ax, y: ay, r: 0 }); this.lastWave = this.t; }
      this.waves.forEach(w => w.r += dt * 260); this.waves = this.waves.filter(w => w.r < Math.max(this.w, this.h));
      for (const d of this.pts) {
        const dist = Math.hypot(d.gx - ax, d.gy - ay), near = dist < R ? 1 - dist / R : 0;
        if (k === 'order') {
          d.e += ((near > 0 ? 1 : 0) - d.e) * (near > 0 ? .2 : .02);
          const tx = d.bx + (d.gx - d.bx) * d.e, ty = d.by + (d.gy - d.by) * d.e;
          if (reduce) { d.x = tx; d.y = ty; } else { d.x += (tx - d.x) * .15; d.y += (ty - d.y) * .15; }
          ctx.fillStyle = d.e > .5 ? C.calm : mix(C.indiff, C.pale, d.e * 2); ctx.beginPath(); ctx.arc(d.x, d.y, 1.8 + d.e * 1.5, 0, 6.2832); ctx.fill();
        } else if (k === 'network') {
          d.e = Math.max(d.e * .994, near); d.x = d.bx; d.y = d.by;
        } else {
          let push = 0, heat = 0;
          for (const w of this.waves) { const dd = Math.hypot(d.gx - w.x, d.gy - w.y), q = Math.abs(dd - w.r);
            if (q < 30) { const f = (1 - q / 30) * Math.max(0, 1 - w.r / 900); push += f * 10; heat = Math.max(heat, f); } }
          d.e = Math.max(d.e * .985, heat);
          const a = Math.atan2(d.gy - ay, d.gx - ax); d.x = d.gx + Math.cos(a) * push; d.y = d.gy + Math.sin(a) * push;
          ctx.fillStyle = d.e > .02 ? mix(C.indiff, C.delight, Math.min(1, d.e * 1.4)) : C.indiff; ctx.beginPath(); ctx.arc(d.x, d.y, 1.8 + d.e * 2.2, 0, 6.2832); ctx.fill();
        }
      }
      if (k === 'network') {
        const P = this.pts, cols = this.cols; ctx.lineWidth = 1.2;
        P.forEach((d, i) => { if (d.e < .06) return;
          [1, cols, cols + 1, cols - 1].forEach(o => { const n = P[i + o]; if (!n || n.e < .06 || (o === 1 && n.gy !== d.gy)) return;
            ctx.strokeStyle = 'rgba(114,177,114,' + Math.min(1, Math.min(d.e, n.e) * 1.1) + ')'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(n.x, n.y); ctx.stroke(); }); });
        P.forEach(d => { ctx.fillStyle = d.e > .06 ? mix(TRUST_PALE, C.trust, Math.min(1, d.e * 1.5)) : C.indiff; ctx.beginPath(); ctx.arc(d.x, d.y, 1.8 + d.e * 2.2, 0, 6.2832); ctx.fill(); });
      }
    }
  }

  const fields = [];
  const start = () => {
    document.querySelectorAll('canvas[data-field="hero"]').forEach(cv => fields.push(new Field(cv, heroBuild, { host: cv.closest('.hero') })));
    document.querySelectorAll('canvas[data-pattern]').forEach(cv => fields.push(new Field(cv, patterns[cv.dataset.pattern], { radius: 90, push: 22, ghost: false })));
    document.querySelectorAll('canvas[data-current]').forEach(cv => fields.push(new Current(cv)));
    document.querySelectorAll('canvas[data-band]').forEach(cv => fields.push(new Band(cv)));
    document.querySelectorAll('canvas[data-field="contact"]').forEach(cv => fields.push(new Field(cv, contactBuild, { host: cv.closest('section'), radius: 120, push: 26 })));
    let last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; fields.forEach(f => f.tick(dt)); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => fields.forEach(f => f.resize()), 150); });

  /* Header, mobile menu, perspective lines */
  const hdr = document.getElementById('hdr'), lines = [...document.querySelectorAll('.persp .ln')];
  const btn = document.querySelector('.menu-btn'), list = document.getElementById('nav-list');
  const onScroll = () => {
    hdr.classList.toggle('solid', scrollY > 40 || list.classList.contains('open'));
    lines.forEach(l => l.classList.toggle('on', l.getBoundingClientRect().top < innerHeight * .72));
  };
  const setMenu = open => { list.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; onScroll(); };
  btn.addEventListener('click', () => setMenu(!list.classList.contains('open')));
  list.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Reveal on scroll */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));

  /* Contact page: highlight the topic a visitor came from (contact.html?topic=product) */
  const topic = new URLSearchParams(location.search).get('topic');
  if (topic) document.querySelectorAll('.way[data-topic="' + CSS.escape(topic) + '"]').forEach(el => el.classList.add('picked'));

  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
})();

/* Services: each service name is made of dots that scatter and re-form (from concepts/services-v3.html) */
(() => {
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = [33, 31, 28];
  const COL = { frame: [101, 160, 254], network: [114, 177, 114], melt: [255, 158, 125] };
  const rgb = (a, b, t) => `rgb(${a[0] + (b[0] - a[0]) * t | 0},${a[1] + (b[1] - a[1]) * t | 0},${a[2] + (b[2] - a[2]) * t | 0})`;

  class Word {
    constructor(sec) {
      this.sec = sec; this.cv = sec.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
      this.kind = sec.dataset.kind; this.lines = sec.dataset.lines.split('|'); this.col = COL[this.kind];
      this.mx = this.my = -1e4; this.pmx = this.pmy = -1e4; this.speed = 0; this.visible = false; this.born = false; this.t = 0;
      const move = e => { const r = this.cv.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; };
      sec.addEventListener('pointermove', move); sec.addEventListener('pointerdown', move);
      sec.addEventListener('pointerleave', () => { this.mx = this.my = -1e4; });
      this.build();
    }
    build() {
      const m = parseFloat(getComputedStyle(this.sec).paddingLeft), lh = .86;
      // the word's size comes from the width only; the section is just tall enough to hold it
      const off = document.createElement('canvas'), o = off.getContext('2d');
      o.font = `760 100px 'Bricolage Grotesque'`;
      const widest = Math.max(...this.lines.map(l => o.measureText(l).width)), cw = this.sec.clientWidth;
      let fs = Math.min((cw - m * 2) / widest * 100, cw * .16, 250);
      fs = this.forceFs || Math.max(56, fs); this.fs = fs;
      const space = this.sec.querySelector('.space'); space.style.height = Math.round(this.lines.length * fs * lh + fs * .12) + 'px';
      const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR); this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      off.width = Math.ceil(this.w); off.height = Math.ceil(this.h);
      o.font = `760 ${fs}px 'Bricolage Grotesque'`; o.textBaseline = 'alphabetic'; o.fillStyle = '#000';
      const base = space.getBoundingClientRect().bottom - r.top - fs * .12; // baseline sits at the bottom of the reserved space
      const foot = this.sec.querySelector('.foot'); if (foot && innerWidth > 760) foot.style.bottom = Math.round(this.h - base) + 'px';
      this.lines.forEach((l, i) => { o.save(); o.translate(m - fs * .03, base - (this.lines.length - 1 - i) * fs * lh); o.fillText(l, 0, 0); o.restore(); });
      // letter-spacing tighten is approximated by font weight; sample the ink
      const g = this.forceG || Math.max(4, Math.round(fs / 46)); this.g = g; this.rad = g * .42;
      const data = o.getImageData(0, 0, off.width, off.height).data, pts = [];
      for (let y = g / 2 | 0; y < off.height; y += g) for (let x = g / 2 | 0; x < off.width; x += g) if (data[(y * off.width + x) * 4 + 3] > 128) pts.push(x, y);
      const old = this.p;
      this.p = [];
      for (let i = 0; i < pts.length; i += 2) {
        const hx = pts[i], hy = pts[i + 1];
        this.p.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, e: 0, melt: 0, ph: Math.random() * 6.28 });
      }
      if (!this.born && !reduce) this.p.forEach(p => { p.x = Math.random() * this.w; p.y = Math.random() * this.h * .9; p.e = 1; });
      if (old && this.born) this.born = true;
      this.draw();
    }
    assemble() { this.born = true; }
    tick(dt) {
      const vr = this.sec.getBoundingClientRect(); this.visible = vr.bottom > 0 && vr.top < innerHeight; // on screen?
      if (this.visible && !this.born && vr.top < innerHeight * .8) this.assemble();
      if (!this.visible || reduce) return;
      this.t += dt;
      let mdx = this.mx - this.pmx, mdy = this.my - this.pmy; if (Math.abs(mdx) > 300 || Math.abs(mdy) > 300) mdx = mdy = 0;
      const sp = Math.hypot(mdx, mdy) / Math.max(dt, .001);
      this.speed += (Math.min(sp, 3000) - this.speed) * .2; this.pmx = this.mx; this.pmy = this.my;
      const R = Math.max(70, this.g * 22), push = 1700 + this.speed * 1.6, k = this.kind;
      const K = k === 'frame' ? 120 : k === 'network' ? 60 : 20, D = k === 'frame' ? .8 : k === 'network' ? .87 : .9;
      const born = this.born;
      for (const p of this.p) {
        let ax = 0, ay = 0;
        const dx = p.x - this.mx, dy = p.y - this.my, d = Math.hypot(dx, dy);
        if (k === 'frame') { if (d < R * .8 && born) { const f = d < R * .5 ? 1 : (1 - (d - R * .5) / (R * .3)); p.x += mdx * f; p.y += mdy * f; p.vx *= .4; p.vy *= .4; p.e = Math.max(p.e, f); p.sel = Math.max(p.sel || 0, f); } p.sel = (p.sel || 0) * .96; }
        else if (d < R && d > .01) { const f = (1 - d / R); ax += dx / d * push * f * 2.2; ay += dy / d * push * f * 2.2; p.e = Math.min(1, p.e + f * .5); if (k === 'melt') p.melt = Math.min(1, p.melt + f * .6); }
        if (born) {
          if (k === 'melt') { // drips down first, then floats home with a soft wobble
            ay += 620 * p.melt; p.melt *= .985;
            ax += (p.hx - p.x) * K * (1 - p.melt) + Math.sin(this.t * 2 + p.ph) * 14 * p.e;
            ay += (p.hy - p.y) * K * (1 - p.melt);
          } else if (k === 'frame') { // lets go, then snaps back into alignment
            const held = Math.hypot(p.x - this.mx, p.y - this.my) < R * .8;
            if (!held) { ax += (p.hx - p.x) * K; ay += (p.hy - p.y) * K; }
          } else { ax += (p.hx - p.x) * K; ay += (p.hy - p.y) * K; }
        }
        p.vx = (p.vx + ax * dt) * D; p.vy = (p.vy + ay * dt) * D;
        p.x += p.vx * dt * 60 / 60; p.y += p.vy * dt * 60 / 60;
        if (k === 'melt' && p.y > this.h - 4) { p.y = this.h - 4; p.vy *= -.3; }
        const off = Math.hypot(p.x - p.hx, p.y - p.hy);
        p.e = Math.max(p.e * .985, Math.min(1, off / (this.g * 8)));
      }
      this.draw();
    }
    frame() { // a design-tool selection around the piece being moved
      const sel = this.p.filter(p => p.sel > .25); if (sel.length < 6) { this.fa = Math.max(0, (this.fa || 0) - .08); if (!this.fa) return; } else this.fa = Math.min(1, (this.fa || 0) + .2);
      if (sel.length >= 6) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of sel) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y); }
        const pad = this.rad + 4; this.box = [a - pad, b - pad, c + pad, d + pad]; }
      if (!this.box) return;
      const { ctx } = this, [x0, y0, x1, y1] = this.box, blue = '#4073CC';
      ctx.globalAlpha = this.fa; ctx.strokeStyle = blue; ctx.lineWidth = 1.25; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = '#fff'; for (const [hx, hy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { ctx.fillRect(hx - 4, hy - 4, 8, 8); ctx.strokeRect(hx - 4, hy - 4, 8, 8); }
      const tag = `${Math.round(x1 - x0)} × ${Math.round(y1 - y0)}`; ctx.font = "500 11px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(tag).width + 12, tx = (x0 + x1) / 2 - tw / 2, ty = y1 + 32 > this.h ? y0 - 30 : y1 + 10;
      ctx.fillStyle = blue; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, tw, 20, 4) : ctx.rect(tx, ty, tw, 20); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(tag, tx + 6, ty + 10.5); ctx.globalAlpha = 1;
    }
    draw() {
      const { ctx } = this, k = this.kind, r = this.rad, g = this.g;
      ctx.clearRect(0, 0, this.w, this.h);
      if (k === 'network') { // displaced dots link to their neighbours
        const loose = this.p.filter(p => p.e > .12), cell = g * 5, grid = new Map();
        for (const p of loose) { const key = (p.x / cell | 0) + ',' + (p.y / cell | 0); (grid.get(key) || grid.set(key, []).get(key)).push(p); }
        ctx.lineWidth = 1; ctx.strokeStyle = rgb(INK, this.col, 1);
        for (const p of loose) {
          const cx = p.x / cell | 0, cy = p.y / cell | 0; let n = 0;
          for (let i = -1; i <= 1 && n < 3; i++) for (let j = -1; j <= 1 && n < 3; j++) {
            const b = grid.get((cx + i) + ',' + (cy + j)); if (!b) continue;
            for (const q of b) { if (q === p || q.x < p.x) continue; const dd = Math.hypot(p.x - q.x, p.y - q.y); if (dd > cell) continue;
              ctx.globalAlpha = Math.min(p.e, q.e) * (1 - dd / cell) * .8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); if (++n >= 3) break; }
          }
        }
        ctx.globalAlpha = 1;
      }
      for (const p of this.p) {
        const e = Math.min(1, p.e * 1.4);
        ctx.fillStyle = e > .02 ? rgb(INK, this.col, e) : 'rgb(33,31,28)';
        if (false) {
        } else {
          const rr = k === 'melt' ? r * (1 + e * .7) : r * (1 - e * .2);
          ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill();
        }
      }
      if (k === 'frame') this.frame();
    }
  }

  /* Product: a full-screen halftone field. A slow diagonal wave runs through the dot sizes;
     the word "Product" is hidden in the same grid and only surfaces, softly, as the section scrolls into place.
     The cursor picks up dots like a selected layer (frame, handles, size tag) and they snap back. */
  class Halftone {
    constructor(sec) {
      this.sec = sec; this.cv = sec.querySelector('canvas[data-halftone]'); this.ctx = this.cv.getContext('2d');
      this.pattern = sec.dataset.pattern || 'wave'; this.lines = (sec.dataset.lines || 'Product').split('|');
      this.col = { wave: [[114, 177, 114], [51, 84, 56], '#5B7D60'], hex: [[101, 160, 254], [31, 64, 128], '#4073CC'], ripple: [[255, 158, 125], [173, 80, 71], '#E57E73'] }[this.pattern];
      this.mx = this.my = this.pmx = this.pmy = -1e4; this.t = 0; this.rev = 0; this.fa = 0;
      const move = e => { const r = this.cv.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; };
      sec.addEventListener('pointermove', move); sec.addEventListener('pointerdown', move);
      sec.addEventListener('pointerleave', () => { this.mx = this.my = this.pmx = this.pmy = -1e4; });
      this.resize();
    }
    resize() {
      const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height;
      this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR); this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const m = parseFloat(getComputedStyle(this.sec).paddingLeft), g = this.pattern === 'hex' ? (this.w < 720 ? 7 : 8) : (this.w < 720 ? 10 : 12); this.g = g; // two-line name: a finer grid so the letters read
      const off = document.createElement('canvas'), o = off.getContext('2d'); off.width = Math.ceil(this.w); off.height = Math.ceil(this.h);
      o.font = "760 100px 'Bricolage Grotesque'"; const n = this.lines.length, lh = .86, widest = Math.max(...this.lines.map(l => o.measureText(l).width));
      const lq = this.sec.querySelector('.lede'), lb = lq && this.w >= 720 ? lq.getBoundingClientRect().bottom - r.top : 0; // keep the word below the text
      const fs = Math.min((this.w - m * 2) / widest * 100, this.h * .5 / (n * lh), lb ? (this.h - 54 - lb) / (.94 + (n - 1) * lh) : 1e9);
      o.font = `760 ${fs}px 'Bricolage Grotesque'`; const base = this.h - fs * .22 - (this.w < 720 ? 70 : 24);
      this.lines.forEach((l, i) => o.fillText(l, m - fs * .03, base - (n - 1 - i) * fs * lh));
      const data = o.getImageData(0, 0, off.width, off.height).data; this.p = [];
      const le = this.sec.querySelector('.lede'); if (le) { const q = le.getBoundingClientRect(); this.lede = [q.left - r.left - 12, q.top - r.top - 12, q.right - r.left + 12, q.bottom - r.top + 12]; }
      const hex = this.pattern === 'hex', gy = hex ? g * .87 : g; let row = 0;
      for (let y = g / 2; y < this.h; y += gy, row++) for (let x = g / 2 + (hex && row % 2 ? g / 2 : 0); x < this.w; x += g) {
        const word = data[((y | 0) * off.width + (x | 0)) * 4 + 3] > 120;
        let calm = 1; // dots quieten behind the text on the left so it reads cleanly
        if (this.lede) { const [l, tp, rr, b] = this.lede, ex = Math.max(l - x, 0, x - rr), ey = Math.max(tp - y, 0, y - b); calm = Math.min(1, Math.hypot(ex, ey) / 60); }
        this.p.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, sel: 0, word, calm: .3 + .7 * calm });
      }
      this.draw();
    }
    tick(dt) {
      const vr = this.sec.getBoundingClientRect(); if (vr.bottom < 0 || vr.top > innerHeight) return;
      // the word surfaces as the section settles into the screen, and sinks back as it leaves
      const ih = innerHeight, target = Math.max(0, Math.min(1, 1 - Math.max(0, vr.top) / (ih * .45), 1 - Math.max(0, ih - vr.bottom) / (ih * .45)));
      this.rev += (target - this.rev) * (reduce ? 1 : .05);
      if (reduce) { this.draw(); return; }
      this.t += dt;
      let mdx = this.mx - this.pmx, mdy = this.my - this.pmy; if (Math.abs(mdx) > 200 || Math.abs(mdy) > 200) mdx = mdy = 0;
      this.pmx = this.mx; this.pmy = this.my;
      const R = 70, K = 120, D = .8;
      for (const p of this.p) {
        const d = Math.hypot(p.x - this.mx, p.y - this.my);
        if (d < R) { const f = d < R * .55 ? 1 : 1 - (d - R * .55) / (R * .45); p.x += mdx * f; p.y += mdy * f; p.vx *= .4; p.vy *= .4; p.sel = Math.max(p.sel, f); }
        else { p.vx = (p.vx + (p.hx - p.x) * K * dt) * D; p.vy = (p.vy + (p.hy - p.y) * K * dt) * D; p.x += p.vx * dt; p.y += p.vy * dt; }
        p.sel *= .965;
      }
      this.draw();
    }
    // each service has its own pattern running through the dot sizes (0 = smallest, 1 = largest)
    size(x, y, t) {
      if (this.pattern === 'hex') { // AI-Native: pulses radiate from three drifting nodes, like a system passing signals
        const w = this.w, h = this.h; let v = 0;
        for (let i = 0; i < 3; i++) {
          const nx = w * (.2 + .3 * i + .08 * Math.sin(t * .21 + i * 2)), ny = h * (.5 + .3 * Math.sin(t * .17 + i * 1.7)), d = Math.hypot(x - nx, y - ny);
          v = Math.max(v, (.5 + .5 * Math.cos(d * .05 - t * 1.6)) * Math.exp(-d / 420));
        }
        return v;
      }
      if (this.pattern === 'ripple') { // Emotion: soft rings breathing out from the centre, bent by a slow organic flow
        const d = Math.hypot(x - this.w * .5, y - this.h * .55);
        return .5 + .5 * Math.sin(d * .028 - t * .9 + 1.3 * Math.sin(x * .0042 + t * .3) + 1.3 * Math.cos(y * .005 - t * .25));
      }
      return .5 + .5 * Math.sin((x * .8 + y) * .0105 - t * .55); // Product: a diagonal halftone wave
    }
    draw() {
      const { ctx, g, t } = this; ctx.clearRect(0, 0, this.w, this.h);
      const field = new Path2D(), word = new Path2D(), sel = new Path2D();
      for (const p of this.p) {
        const wave = this.size(p.hx, p.hy, t);
        const rr = g * (p.word ? (this.pattern === 'hex' ? .4 : .27) : (.07 + .15 * wave) * p.calm); // word dots stay steady so the letters read
        const path = p.sel > .2 ? sel : p.word ? word : field;
        path.moveTo(p.x + rr, p.y); path.arc(p.x, p.y, rr, 0, 6.2832);
      }
      const [c5, c9, c7] = this.col; ctx.fillStyle = `rgb(${c5})`; ctx.fill(field);
      // word dots: the same warm grey until the section is in place, then a soft, legible ink
      ctx.fillStyle = rgb(c5, c9, Math.min(1, this.rev * .72)); ctx.fill(word); // 500 → 900 of the service colour
      ctx.fillStyle = c7; ctx.fill(sel);
    }
    frame() {
      const s = this.p.filter(p => p.sel > .25);
      if (s.length >= 6) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of s) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y); }
        this.box = [a - 6, b - 6, c + 6, d + 6]; this.fa = Math.min(1, this.fa + .2); } else this.fa = Math.max(0, this.fa - .08);
      if (!this.box || !this.fa) return;
      const { ctx } = this, [x0, y0, x1, y1] = this.box, blue = '#4073CC';
      ctx.globalAlpha = this.fa; ctx.strokeStyle = blue; ctx.lineWidth = 1.25; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = '#fff'; for (const [hx, hy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { ctx.fillRect(hx - 4, hy - 4, 8, 8); ctx.strokeRect(hx - 4, hy - 4, 8, 8); }
      const tag = `${Math.round(x1 - x0)} × ${Math.round(y1 - y0)}`; ctx.font = "500 11px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(tag).width + 12, tx = (x0 + x1) / 2 - tw / 2, ty = y1 + 32 > this.h ? y0 - 30 : y1 + 10;
      ctx.fillStyle = blue; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, tw, 20, 4) : ctx.rect(tx, ty, tw, 20); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(tag, tx + 6, ty + 10.5); ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1;
    }
  }

  if (document.querySelector('.svc-w')) document.fonts.load("760 100px 'Bricolage Grotesque'").then(() => document.fonts.ready).then(() => {
    const words = [...document.querySelectorAll('.svc-w[data-kind]')].map(s => new Word(s));
    const tones = [...document.querySelectorAll('.svc-p')].map(s => new Halftone(s));
    // every name uses the same letter size, dot size and density as AI-Native Startups
    const share = () => { if (!words.length) return; words.forEach(w => { w.forceG = 0; w.forceFs = 0; w.build(); }); const ref = words.find(w => w.kind === 'network'); words.forEach(w => { w.forceG = ref.g; w.forceFs = ref.fs; w.build(); }); };
    share();
    let last = performance.now();
    const loop = now => { const dt = Math.min(.033, (now - last) / 1000); last = now; words.forEach(w => w.tick(dt)); tones.forEach(h => h.tick(dt)); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    let to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(() => { share(); tones.forEach(h => h.resize()); }, 150); });
  });
})();

/* footer: the studio's local time, always Amsterdam */
(() => {
  const t = document.querySelector('[data-clock]'); if (!t) return;
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Amsterdam', hour: 'numeric', minute: '2-digit' });
  const show = () => { t.textContent = f.format(new Date()); setTimeout(show, 60000 - Date.now() % 60000 + 50); };
  show(); t.closest('div').hidden = false;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) t.textContent = f.format(new Date()); });
})();
