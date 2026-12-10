/*
 * Bungi x Bobby storefront pages, rendered on top of scripts/store.js.
 * Each page sets <body data-page="home|shop|product|cart">.
 */
(function () {
  'use strict';
  const S = window.BobbyStore;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sized = (url, w) => (url ? url + (url.includes('?') ? '&' : '?') + 'width=' + w : '');
  const productUrl = (handle) => '/product.html?id=' + encodeURIComponent(handle);
  const shopUrl = (cat) => '/products.html' + (cat && cat !== 'all' ? '?c=' + cat : '');
  // Shopify's CDN resizes on request, so phones get small files and big screens get sharp ones
  const srcset = (url, widths) => widths.map((w) => esc(sized(url, w)) + ' ' + w + 'w').join(', ');
  const catLabel = (id) => (S.CATEGORIES.find((c) => c.id === id) || {}).label || '';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Display names: older shouty titles drop filler words and even out the capitals;
  // newer titles are shown exactly as written in Shopify.
  const nice = (p) => (p.tidyName === false ? p.name : p.name.replace(/\b(unisex|organic)\b\s*/gi, '').replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase()).replace(/\bt-?shirt/gi, 'T-Shirt'));
  const nm = (p) => esc(nice(p)).replace(/\S+-\S+/g, '<span class="nb">$&</span>');
  const priceHtml = (p) => (p.sale ? '<s>' + S.money(p.basePrice) + '</s><b class="now">' + S.money(p.price) + '</b>' : S.money(p.price));

  /* bag count in the header */
  const showCount = () => document.querySelectorAll('[data-bag-count]').forEach((el) => (el.textContent = S.cart.count));
  S.cart.onChange(showCount);
  showCount();

  /* ---------- the backdrop: bands of faint characters, drawn once. A second, brighter copy that spells
     the name shows only in a round patch that follows the cursor. Nothing is redrawn after load. ---------- */
  function drawSky() {
    const cv = $('#sky'), hot = $('#sky-hot');
    if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || (cv.width === w && cv.height === h)) return;
    const hs = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
    const vn = (u, v) => {
      const xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = hs(xi, yi), b = hs(xi + 1, yi), c = hs(xi, yi + 1), d = hs(xi + 1, yi + 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
    const st = w < 700 ? 15 : 18, G = ' ..·:+', NAME = 'bungi×bobby·';
    const ctxs = [cv, canHover && !still ? hot : null].map((c) => {
      if (!c) return null;
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `700 ${st * 0.72}px "JetBrains Mono",monospace`;
      return x;
    });
    let row = 0;
    for (let yy = st / 2; yy < h; yy += st, row++) {
      let col = row * 5;
      for (let xx = st * 0.3; xx < w; xx += st * 0.62, col++) {
        const n = vn(xx * 0.0042 + 3, yy * 0.011 + 7) * 0.65 + vn(xx * 0.013 + 11, yy * 0.03 + 2) * 0.35;
        const v = Math.min(1, Math.max(0, (n - 0.46) / 0.45));
        if (v > 0.03) {
          ctxs[0].fillStyle = hs(col, row * 3 + 1) > 0.94 ? `rgba(253,145,204,${(0.14 + v * 0.34).toFixed(3)})` : `rgba(143,178,255,${(0.05 + v * 0.2).toFixed(3)})`;
          ctxs[0].fillText(G[Math.min(G.length - 1, 1 + v * (G.length - 1) | 0)], xx, yy);
        }
        if (ctxs[1]) {
          const ch = NAME[col % NAME.length];
          ctxs[1].fillStyle = ch === '×' ? 'rgba(253,145,204,.9)' : `rgba(200,220,255,${(0.2 + n * 0.5).toFixed(2)})`;
          ctxs[1].fillText(ch, xx, yy);
        }
      }
    }
  }
  const fontReady = Promise.race([
    document.fonts ? document.fonts.load('700 11px "JetBrains Mono"') : Promise.resolve(),
    new Promise((r) => setTimeout(r, 1200)),
  ]).catch(() => {});
  fontReady.then(drawSky);
  let skyTimer;
  addEventListener('resize', () => { clearTimeout(skyTimer); skyTimer = setTimeout(drawSky, 200); });

  (function wireTorch() {
    const torch = $('.torch'), hot = $('#sky-hot');
    if (!torch || !hot || !canHover || still) return;
    const R = 230;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, on = false;
    const step = () => {
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      torch.style.transform = `translate3d(${(x - R).toFixed(1)}px,${(y - R).toFixed(1)}px,0)`;
      hot.style.transform = `translate3d(${(R - x).toFixed(1)}px,${(R - y).toFixed(1)}px,0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.4 ? requestAnimationFrame(step) : 0;
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (!on) { on = true; x = tx; y = ty; torch.style.opacity = '1'; }
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { on = false; torch.style.opacity = '0'; });
  })();

  /* ---------- nav bar ---------- */
  const navEl = $('.nav');
  if (navEl) {
    const prog = document.createElement('span');
    prog.className = 'prog';
    navEl.appendChild(prog);
    let navTick = 0;
    const solid = () => {
      navTick = 0;
      navEl.classList.toggle('solid', scrollY > 8);
      const max = document.documentElement.scrollHeight - innerHeight;
      prog.style.transform = `scaleX(${max > 40 ? Math.min(1, scrollY / max).toFixed(4) : 0})`;
    };
    addEventListener('scroll', () => { if (!navTick) navTick = requestAnimationFrame(solid); }, { passive: true });
    solid();
  }
  // phones: a Menu button opens the nav links as a full-screen list
  if (navEl) {
    const links = $('.links', navEl), btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'menu-btn'; btn.textContent = 'Menu';
    btn.setAttribute('aria-expanded', 'false');
    const setOpen = (open) => {
      navEl.classList.toggle('open', open);
      btn.textContent = open ? 'Close' : 'Menu';
      btn.setAttribute('aria-expanded', String(open));
      document.documentElement.style.overflow = open ? 'hidden' : '';
    };
    btn.addEventListener('click', () => setOpen(!navEl.classList.contains('open')));
    if (links) links.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    addEventListener('resize', () => { if (innerWidth > 900) setOpen(false); });
    addEventListener('pageshow', () => setOpen(false));
    navEl.appendChild(btn);
  }
  const markNav = (cat) => document.querySelectorAll('.nav .links a[data-c]').forEach((a) => {
    if (a.dataset.c === cat) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  /* ---------- product photos, drawn in characters until the real photo has arrived ---------- */
  const RAMP = ' .:-=+*o#%@';
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const FG = [255, 255, 255], SH = [143, 178, 255], AC = [253, 145, 204], PK = [150, 62, 128], DK0 = [3, 15, 54], DK1 = [38, 78, 178], DIM = [22, 62, 160];

  // src: a loaded, CORS-clean image. Returns { cv, opaque } or null if the pixels can't be read.
  // True when nearly all of the picture's outer edge is white: a mockup on a plain white backdrop.
  // Checks a ring a few pixels in from the edge: resized photos often get a faint grey line on the
  // outermost pixels, which would otherwise hide a white backdrop.
  function whiteEdges(d, w, h, min, inset = 0) {
    const k = Math.min(inset, Math.floor(Math.min(w, h) / 4));
    let white = 0, all = 0;
    const at = (x, y) => { const i = (y * w + x) * 4; all++; if (d[i] >= min && d[i + 1] >= min && d[i + 2] >= min) white++; };
    for (let x = k; x < w - k; x++) { at(x, k); at(x, h - 1 - k); }
    for (let y = k + 1; y < h - 1 - k; y++) { at(k, y); at(w - 1 - k, y); }
    return white / all > 0.9;
  }
  // True when nearly all of the outer edge is see-through: a photo that is already a cut-out.
  function clearEdges(d, w, h) {
    let clear = 0, all = 0;
    const at = (x, y) => { all++; if (d[(y * w + x) * 4 + 3] < 16) clear++; };
    for (let x = 0; x < w; x++) { at(x, 0); at(x, h - 1); }
    for (let y = 1; y < h - 1; y++) { at(0, y); at(w - 1, y); }
    return clear / all > 0.9;
  }
  // The garment's box inside a product photo, with a little room around it, so it can fill its frame
  // instead of floating small in a big empty square. white: a white backdrop counts as empty too.
  // Null when the garment already fills the picture.
  function garmentBox(d, w, h, white) {
    const rows = new Int32Array(h), cols = new Int32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 40 || (white && d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244)) continue;
      rows[y]++; cols[x]++;
    }
    const minR = Math.max(1, w * 0.004), minC = Math.max(1, h * 0.004);
    let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
    while (y0 < h && rows[y0] < minR) y0++;
    while (y1 > y0 && rows[y1] < minR) y1--;
    while (x0 < w && cols[x0] < minC) x0++;
    while (x1 > x0 && cols[x1] < minC) x1--;
    if (y0 >= y1 || x0 >= x1) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw > w * 0.92 && bh > h * 0.92) return null;
    return { x: x0, y: y0, w: bw, h: bh, pad: Math.round(Math.max(bw, bh) * 0.04) };
  }

  // Removes a plain white backdrop: only the white that reaches the picture's edge goes, so white
  // garments and white in a print stay. Swaps the <img> to the cut-out; resolves when it is shown.
  const cutCache = new Map();
  function clearWhite(img) {
    if (!img.naturalWidth || img.dataset.cut) return Promise.resolve(false);
    // Work from a copy sharp enough for the space it fills (the browser may have picked a small one).
    const need = Math.ceil((img.clientWidth || 360) * Math.min(devicePixelRatio || 1, 2));
    const width = [720, 960, 1280, 1600].find((x) => x >= need) || 1600;
    const key = (img.currentSrc || img.src).replace(/([?&])width=\d+/, '$1width=' + width);
    let job = cutCache.get(key);
    if (!job) {
      // naturalWidth of a srcset image is in CSS pixels, so read the real size from a plain copy
      job = new Promise((ok) => {
        const full = new Image();
        full.crossOrigin = 'anonymous';
        full.onload = () => ok(full);
        full.onerror = () => ok(null);
        full.src = key;
      }).then((full) => new Promise((resolve) => {
        if (!full || !full.naturalWidth) { resolve(null); return; }
        const k = Math.min(1, 1600 / Math.max(full.naturalWidth, full.naturalHeight));
        const w = Math.round(full.naturalWidth * k), h = Math.round(full.naturalHeight * k);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c = cv.getContext('2d', { willReadFrequently: true });
        let data;
        try { c.drawImage(full, 0, 0, w, h); data = c.getImageData(0, 0, w, h); } catch (_) { resolve(null); return; }
        const d = data.data;
        const cutBg = whiteEdges(d, w, h, 244, 3);
        if (!cutBg && !clearEdges(d, w, h)) { resolve(null); return; }   // a real photo: leave it whole
        const n = w * h, bg = new Uint8Array(n), stack = new Int32Array(n);
        const pale = (p) => cutBg && d[p * 4] >= 248 && d[p * 4 + 1] >= 248 && d[p * 4 + 2] >= 248;
        let top = 0;
        const seed = (p) => { if (!bg[p]) { bg[p] = 1; stack[top++] = p; } };
        for (let x = 0; x < w; x++) for (let r = 0; r < 3; r++) { seed(r * w + x); seed((h - 1 - r) * w + x); }   // the outer few pixels count as backdrop
        for (let y = 0; y < h; y++) for (let r = 0; r < 3; r++) { seed(y * w + r); seed(y * w + w - 1 - r); }
        while (top) {
          const p = stack[--top], x = p % w;
          if (x > 0 && !bg[p - 1] && pale(p - 1)) { bg[p - 1] = 1; stack[top++] = p - 1; }
          if (x < w - 1 && !bg[p + 1] && pale(p + 1)) { bg[p + 1] = 1; stack[top++] = p + 1; }
          if (p >= w && !bg[p - w] && pale(p - w)) { bg[p - w] = 1; stack[top++] = p - w; }
          if (p < n - w && !bg[p + w] && pale(p + w)) { bg[p + w] = 1; stack[top++] = p + w; }
        }
        // The rim: pixels up to 2 steps from the backdrop are the garment blended with white. Each takes
        // the colour of the garment just inside it, and is see-through in proportion to how much white
        // it held, so a black shirt gets no pale outline.
        const ring = new Uint8Array(n);                    // 1–2: steps from the backdrop
        for (let step = 1; step <= (cutBg ? 2 : 0); step++) {
          for (let p = 0; p < n; p++) {
            if (bg[p] || ring[p]) continue;
            const x = p % w, near = (q) => bg[q] || ring[q] === step - 1 && ring[q] > 0;
            if ((x > 0 && near(p - 1)) || (x < w - 1 && near(p + 1)) || (p >= w && near(p - w)) || (p < n - w && near(p + w))) ring[p] = step;
          }
        }
        const lum = (q) => d[q * 4] * 0.3 + d[q * 4 + 1] * 0.59 + d[q * 4 + 2] * 0.11;
        for (let p = 0; p < n; p++) {
          if (bg[p]) { d[p * 4 + 3] = 0; continue; }
          if (!ring[p]) continue;
          const x = p % w, y = (p / w) | 0;
          let ref = -1, refL = 256;
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            const q = yy * w + xx;
            if (bg[q] || ring[q]) continue;
            const L = lum(q);
            if (L < refL) { refL = L; ref = q; }
          }
          if (ref < 0) { d[p * 4 + 3] = 0; continue; }       // a sliver with no garment behind it
          const a = refL >= 250 ? 1 : Math.max(0, Math.min(1, (255 - lum(p)) / (255 - refL)));
          d[p * 4] = d[ref * 4]; d[p * 4 + 1] = d[ref * 4 + 1]; d[p * 4 + 2] = d[ref * 4 + 2];
          d[p * 4 + 3] = Math.round(a * 255);
        }
        c.putImageData(data, 0, 0);
        // trim the empty space around the garment
        const box = garmentBox(d, w, h, false);
        let out = cv;
        if (box) {
          out = document.createElement('canvas');
          out.width = box.w + box.pad * 2; out.height = box.h + box.pad * 2;
          out.getContext('2d').drawImage(cv, box.x, box.y, box.w, box.h, box.pad, box.pad, box.w, box.h);
        }
        out.toBlob((b) => resolve(b ? URL.createObjectURL(b) : null), 'image/png');
      }));
      cutCache.set(key, job);
    }
    return job.then((url) => {
      if (!url) return false;
      return new Promise((resolve) => {
        // wait for the decode too, so the shirt is ready to paint when it is revealed
        const done = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(true));
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        img.dataset.cut = '1';
        img.removeAttribute('srcset');
        img.src = url;
      });
    });
  }

  function ascii(src, w, h, fill) {
    if (!w || !h || !src.naturalWidth) return null;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const fs = w < 240 ? 5 : w < 480 ? 6.2 : 7.4, cw = fs * 0.62;
    const cols = Math.max(8, Math.round(w / cw)), rows = Math.max(8, Math.round(h / fs));
    const o = document.createElement('canvas');
    o.width = cols; o.height = rows;
    const x = o.getContext('2d', { willReadFrequently: true });
    // frame it the way the finished photo will be: trimmed to the garment (a photo that is already trimmed is left as it is)
    let bx = 0, by = 0, bw = src.naturalWidth, bh = src.naturalHeight;
    if (!(src.dataset && src.dataset.cut)) {
      const q = Math.min(1, 160 / Math.max(bw, bh)), tw = Math.max(1, Math.round(bw * q)), th = Math.max(1, Math.round(bh * q));
      const t = document.createElement('canvas'); t.width = tw; t.height = th;
      const tc = t.getContext('2d', { willReadFrequently: true });
      try {
        tc.drawImage(src, 0, 0, tw, th);
        const td = tc.getImageData(0, 0, tw, th).data, white = whiteEdges(td, tw, th, 244, 1);
        const b = (white || clearEdges(td, tw, th)) ? garmentBox(td, tw, th, white) : null;
        if (b) {
          bx = Math.max(0, (b.x - b.pad) / q); by = Math.max(0, (b.y - b.pad) / q);
          bw = Math.min(src.naturalWidth - bx, (b.w + b.pad * 2) / q); bh = Math.min(src.naturalHeight - by, (b.h + b.pad * 2) / q);
        }
      } catch (_) { return null; }
    }
    const k = Math.min(w / bw, h / bh);
    const dw = bw * k / w * cols, dh = bh * k / h * rows;
    x.imageSmoothingQuality = 'high';
    let d;
    try { x.drawImage(src, bx, by, bw, bh, (cols - dw) / 2, (rows - dh) / 2, dw, dh); d = x.getImageData(0, 0, cols, rows).data; } catch (_) { return null; }
    const mid = (Math.floor(rows / 2) * cols) * 4;
    let opaque = d[mid + 3] > 200 && d[mid + (cols - 1) * 4 + 3] > 200 && d[(Math.floor(cols / 2)) * 4 + 3] > 200;
    // A product shot on plain white (most print-on-demand mockups) is cut out rather than framed.
    const whiteBg = opaque && whiteEdges(d, cols, rows, 244, 1);
    if (whiteBg) opaque = false;
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    if (fill) { c.fillStyle = fill; c.fillRect(0, 0, w, h); }
    c.font = `700 ${(fs * 1.22).toFixed(2)}px "JetBrains Mono",monospace`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const sx = w / cols, sy = h / rows, last = RAMP.length - 1;
    for (let y = 0; y < rows; y++) for (let xx = 0; xx < cols; xx++) {
      const i = (y * cols + xx) * 4;
      if (d[i + 3] < 90) continue;
      if (whiteBg && d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244) continue;
      const R = d[i], G = d[i + 1], B = d[i + 2], L = (R * 0.3 + G * 0.59 + B * 0.11) / 255;
      const mx = Math.max(R, G, B), sat = mx ? (mx - Math.min(R, G, B)) / mx : 0;
      let col, den;
      if (sat > 0.3 && L > 0.2 && L < 0.92) { col = mix(PK, AC, L); den = 0.3 + 0.65 * L; }      // anything coloured turns pink
      else if (opaque) { col = mix(DIM, FG, L); den = L; }
      else if (L < 0.38) { col = mix(DK0, DK1, L / 0.38); den = 1 - L * 0.9; }                       // dark cloth: a dense, darker shape
      else { col = mix(SH, FG, (L - 0.38) / 0.62); den = 0.3 + 0.7 * L; }
      const ch = RAMP[Math.min(last, den * last + 0.5 | 0)];
      if (ch === ' ') continue;
      c.fillStyle = `rgb(${col[0] >> 3 << 3},${col[1] >> 3 << 3},${col[2] >> 3 << 3})`;
      c.fillText(ch, (xx + 0.5) * sx, (y + 0.5) * sy);
    }
    return { cv, opaque, whiteBg };
  }

  // shot: a .shot element holding the real <img>. o.url: the photo. o.from: an already-loaded small image to draw from.
  function develop(shot, o) {
    const img = $('img', shot);
    if (!img) return;
    if (img.dataset.src) {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      img.removeAttribute('data-src'); img.removeAttribute('data-srcset');
    }
    if (still) {
      const cut = () => clearWhite(img).finally(() => shot.classList.add('done'));
      if (img.complete && img.naturalWidth) cut(); else img.addEventListener('load', cut, { once: true });
      return;
    }
    let t0 = 0, drawn = false, loaded = img.complete && img.naturalWidth > 0, gone = false, cutting = false;
    const finish = () => {
      if (gone || !shot.isConnected) return;
      gone = true;
      shot.classList.add('dev');
      setTimeout(() => { const c = $('canvas', shot); if (c) c.remove(); shot.classList.add('done'); }, 820);
    };
    const go = () => {
      if (!drawn || !loaded) return;
      if (cutting !== 'done') {                         // cut a white backdrop first (no-op for other photos)
        if (!cutting) { cutting = true; clearWhite(img).finally(() => { cutting = 'done'; go(); }); }
        return;
      }
      setTimeout(finish, Math.max(0, (o.min || 420) - (performance.now() - t0)));
    };
    if (!loaded) {
      img.addEventListener('load', () => { loaded = true; go(); }, { once: true });
      img.addEventListener('error', () => { loaded = true; go(); }, { once: true });
    }
    const paint = (src) => {
      const r = shot.getBoundingClientRect();
      const a = src ? ascii(src, shot.clientWidth || r.width, shot.clientHeight || r.height) : null;
      if (a) { if (a.opaque) shot.classList.add('snap'); shot.appendChild(a.cv); t0 = performance.now(); }
      drawn = true; go();
    };
    if (o.from && o.from.complete && o.from.naturalWidth) { paint(o.from); return; }
    const tiny = new Image();
    tiny.crossOrigin = 'anonymous';
    tiny.onload = () => fontReady.then(() => paint(tiny));
    tiny.onerror = () => paint(null);
    tiny.src = sized(o.url, 120);
  }

  // The photo's address sits in data- attributes and develop() starts the download when the shot nears the
  // screen. It can't be left to loading="lazy": the photo is fully clipped away until it resolves, and
  // browsers never lazy-load an image with no visible area, so a first-time visitor would never get it.
  const shotHtml = (url, sizes, alt) => `<span class="shot" data-src="${esc(url)}"><img data-src="${esc(sized(url, 720))}" data-srcset="${srcset(url, [360, 480, 720, 960, 1280])}" sizes="${sizes}" alt="${esc(alt || '')}" decoding="async" crossorigin="anonymous"></span>`;

  // Photos start resolving as they come into view, a beat apart so a row doesn't pop all at once.
  function wireShots(root) {
    const shots = [...root.querySelectorAll('.shot[data-src]')];
    if (!('IntersectionObserver' in window)) { shots.forEach((s) => develop(s, { url: s.dataset.src })); return; }
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        develop(e.target, { url: e.target.dataset.src, min: 380 + 110 * (n++ % 4) });
      });
    }, { rootMargin: '160px' });
    shots.forEach((s) => io.observe(s));
    if (!canHover || still) return;
    shots.forEach((s) => {
      const host = s.closest('.item');
      if (host) host.addEventListener('pointerenter', () => scan(s));
    });
  }

  // On hover a band of characters passes down the photo once.
  function scan(shot) {
    const img = $('img', shot);
    if (!shot.classList.contains('done') || $('canvas', shot) || !img || !img.naturalWidth) return;
    const a = ascii(img, shot.clientWidth, shot.clientHeight, '#0a2f8c');
    if (!a) return;
    a.cv.className = 'scan';
    a.cv.addEventListener('animationend', () => a.cv.remove());
    shot.appendChild(a.cv);
  }

  // worn: show the photo of the piece being worn, where there is one (it develops as a print)
  const item = (p, sizes, attrs = '', worn = false) => `<a class="item"${attrs}${worn && p.worn ? ' data-worn' : ''} href="${productUrl(p.handle)}">${shotHtml(worn && p.worn ? p.worn : p.image, sizes)}${p.sale ? `<span class="tag">−${p.sale}%</span>` : ''}
    <span class="cap"><span class="nm">${nm(p)}</span><span class="pr">${priceHtml(p)}</span></span></a>`;

  async function loadProducts(el) {
    try { return await S.products(); } catch (_) {
      if (el) el.innerHTML = '<p class="msg">The shop didn’t load. Refresh the page to try again.</p>';
      return null;
    }
  }

  /* ---------- home ---------- */
  // Everything on the home page that moves with the scroll, in one pass per frame:
  // Bobby steps aside, the two halves of the name part, each pick drifts at its own pace,
  // and the type names slide across behind them.
  function wireStage() {
    const bob = $('.bob'), world = $('.world'), w1 = $('.hero .w1'), w2 = $('.hero .w2'), cue = $('.cue'), about = $('.about');
    if (!bob || !world) return { measure() {} };
    let tick = 0, items = [], ghosts = [], aboutTop = 0, aboutT = -1;
    const place = () => {
      tick = 0;
      const y = scrollY, vh = innerHeight, vw = innerWidth, wide = vw > 900;
      const p = Math.max(0, Math.min(1, y / (vh * 0.85))), e = p * p * (3 - 2 * p);
      bob.style.transform = wide ? `translate3d(${(-e * vw * 0.29).toFixed(1)}px,0,0)` : '';
      if (w1 && w2) {
        w1.style.transform = wide ? `translate3d(${(-e * vw * 0.2).toFixed(1)}px,-50%,0)` : '';
        w2.style.transform = wide ? `translate3d(${(e * vw * 0.2).toFixed(1)}px,-50%,0)` : '';
      }
      if (cue) cue.style.opacity = Math.max(0, 1 - p * 5).toFixed(2);
      if (about) {   // his cut-outs slide in as the pink block arrives
        const t = wide && !still ? Math.max(0, Math.min(1, 1 - (y + vh - aboutTop) / (vh * 0.85))) : 0, q = Math.round(t * 200) / 200;
        if (q !== aboutT) { aboutT = q; about.style.setProperty('--t', q); }
      }
      const c = y + vh / 2;
      for (const it of items) {
        const d = it.mid - c;
        if (it.k && Math.abs(d) < vh * 1.3) it.el.style.transform = `translate3d(0,${(d * it.k).toFixed(1)}px,0)`;
      }
      for (const g of ghosts) {
        const d = g.mid - c;
        if (Math.abs(d) < vh * 1.4) g.el.style.transform = `translate3d(${(g.base + g.dir * d * 0.5).toFixed(1)}px,-50%,0)`;
      }
    };
    const measure = () => {
      world.querySelectorAll('.ghost').forEach((g) => g.remove());
      ghosts = [];
      const wide = innerWidth > 900, top = world.getBoundingClientRect().top + scrollY, seen = {};
      if (about) aboutTop = about.getBoundingClientRect().top + scrollY;
      items = [...document.querySelectorAll('.scatter .item')].map((el, i) => {
        el.style.transform = '';
        const r = el.getBoundingClientRect();
        return { el, mid: r.top + scrollY + r.height / 2, k: wide && !still ? [0.07, -0.06, -0.035, 0.09][i % 4] : 0 };
      });
      if (wide) items.forEach((it) => {
        const cat = it.el.dataset.cat;
        if (!cat || seen[cat]) return;
        seen[cat] = 1;
        const g = document.createElement('span');
        g.className = ghosts.length % 2 ? 'ghost pk' : 'ghost';
        g.setAttribute('aria-hidden', 'true');
        g.textContent = catLabel(cat);
        g.style.top = (it.mid - top) + 'px';
        world.appendChild(g);
        ghosts.push({ el: g, mid: it.mid, base: (innerWidth - g.offsetWidth) / 2, dir: ghosts.length % 2 ? 1 : -1 });
      });
      place();
    };
    addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(place); }, { passive: true });
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    place();
    return { measure };
  }

  async function homePage() {
    const stage = wireStage();
    const el = $('#scatter');
    el.innerHTML = '<p class="msg">Loading…</p>';
    const list = await loadProducts(el);
    if (!list) return;
    // The featured pieces, then new merch from each type to show the range; the older
    // "BUNGI X BOBBY …" pieces stay in the shop only.
    const fresh = list.filter((p) => !p.tidyName);
    const picks = fresh.filter((p) => p.featured >= 0);
    for (let round = 0; picks.length < 8 && round < 4; round++) {
      S.CATEGORIES.forEach((c) => {
        const next = fresh.find((p) => p.category === c.id && !picks.includes(p));
        if (next && picks.length < 8 && fresh.filter((p) => p.category === c.id && picks.includes(p)).length <= round) picks.push(next);
      });
    }
    if (!picks.length) picks.push(...list.slice(0, 8));
    el.innerHTML = picks.map((p) => item(p, '(max-width: 900px) 46vw, 32vw', ` data-cat="${p.category}"`, true)).join('');
    const n = $('#all-n');
    if (n) n.textContent = list.length;
    wireShots(el);
    weekStrip(fresh);
    stage.measure();
  }

  // The week as a calendar: one shirt per day, Monday to Sunday (each design is named for its day; a tee
  // when the day has one). Today's date is circled and a line along the top fills as the week goes by.
  // Bobby sits on top and is a toy: click or tap a day (or use the arrow keys) and he hops across the
  // days to it; drag him and drop him on a day; poke him and he jumps on the spot.
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const MONTH = (d) => d.toLocaleString('en-US', { month: 'short' }).toLowerCase();
  function weekStrip(list) {
    const box = $('#week'), el = $('#days');
    if (!box || !el) return;
    const rows = DAYS.map((day, i) => {
      const mine = list.filter((p) => new RegExp('\\b' + day + '\\b', 'i').test(p.name));
      return { day, i, p: mine.find((p) => p.category === 'tees') || mine[0] };
    }).filter((r) => r.p);
    if (rows.length < 3) return;
    let shownFor = '', at = -1, goal = -1, bob = null, busy = false, queued = -1, face = 1;
    const cells = () => [...el.querySelectorAll('.day')];

    // the pawn: any of the rabbits printed on the day shirts (cut out of the shirts in /assets/bobby/pawns)
    const PAWNS = { monday: [360, 327], tuesday: [250, 360], wednesday: [243, 360], thursday: [360, 244], friday: [360, 344], saturday: [360, 118], sunday: [265, 360] };
    const pick = $('#pawn'), shirtName = (p) => p.name.replace(/\s*-\s*Cotton T-Shirt\s*$/i, '').replace(/\s*-\s*Hoodie\s*$/i, '').trim();
    let pawn = '';
    try { pawn = localStorage.getItem('bobby-pawn') || ''; } catch (_) {}
    if (!PAWNS[pawn] || !rows.some((r) => r.day === pawn)) pawn = (rows.find((r) => r.i === (new Date().getDay() + 6) % 7) || rows[0]).day;
    if (pick) {
      pick.innerHTML = rows.map(({ day, p }) => `<option value="${day}">${shirtName(p)}</option>`).join('');
      pick.value = pawn;
      pick.addEventListener('change', () => {
        pawn = pick.value;
        try { localStorage.setItem('bobby-pawn', pawn); } catch (_) {}
        dress();
        if (!busy && at >= 0) hopTo(at); // a little jump to say hello
      });
    }
    // size each rabbit to about the same area, so a lying one isn't a giant and a sitting one isn't tiny
    function dress() {
      if (!bob) return;
      const [w, h] = PAWNS[pawn], ar = w / h, small = innerWidth <= 900, area = 68 * 95 * (small ? 0.62 : 1), most = small ? 100 : 140;
      let pw = Math.sqrt(area * ar), ph = pw / ar;
      if (pw > most) { pw = most; ph = pw / ar; }
      const box = $('.bob-in', bob), img = $('img', box);
      box.style.setProperty('--pw', pw.toFixed(1) + 'px'); box.style.setProperty('--ph', ph.toFixed(1) + 'px');
      img.src = `/assets/bobby/pawns/${pawn}.webp`; img.width = w; img.height = h;
    }

    function render() {
      const now = new Date(), ti = (now.getDay() + 6) % 7;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ti);
      shownFor = monday.toDateString() + ti;
      el.innerHTML = rows.map(({ day, i, p }, k) => {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        const when = i < ti ? 'past' : i === ti ? 'today' : 'next';
        const month = k === 0 || d.getDate() === 1 ? `<i>${MONTH(d)}</i>` : '';
        return `<li class="day ${when}" style="--fill:${when === 'past' ? 1 : 0}">
          <button type="button" class="hop" data-k="${k}" aria-label="Hop the rabbit to ${day}">
            <span class="bar"><b></b></span>
            <span class="dh"><span class="dn">${day.slice(0, 3)}</span><span class="dd">${month}<b>${d.getDate()}</b></span></span>
          </button>
          ${item({ ...p, name: p.name.replace(/\s*-\s*Cotton T-Shirt\s*$/i, '') }, '(max-width: 900px) 62vw, 15vw')}</li>`;
      }).join('') + '<li class="swipe" aria-hidden="true">swipe for another day</li><li class="hopper" aria-hidden="true"><span class="bob-in"><img alt="" draggable="false" decoding="async"></span></li>';
      $('#week-h sup').textContent = rows.length;
      box.hidden = false;
      bob = $('.hopper', el);
      dress();
      wireShots(el);
      wireBob();
      const k = rows.findIndex((r) => r.i === ti);
      at = -1; goal = -1;
      requestAnimationFrame(() => { land(k >= 0 ? k : 0, false); tick(); });
    }

    // where Bobby stands on day k: the middle of its top line
    function spot(k) {
      const d = cells()[k];
      if (!d) return { x: 0, y: 0 };
      const b = $('.bar', d).getBoundingClientRect(), r = el.getBoundingClientRect();
      return { x: b.left - r.left + b.width / 2, y: b.top - r.top };
    }
    const place = (x, y) => { bob.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; bob.dataset.x = x; bob.dataset.y = y; };

    function land(k, show = true) {
      at = k;
      const s = spot(k);
      place(s.x, s.y);
      cells().forEach((d, j) => d.classList.toggle('on', j === k));
      if (!show) return;
      const d = cells()[k];
      d.classList.remove('landed'); void d.offsetWidth; d.classList.add('landed');
      $('.bob-in', bob).animate([{ transform: 'scale(1.18,.8)' }, { transform: 'scale(.94,1.06)' }, { transform: 'scale(1,1)' }], { duration: 320, easing: 'ease-out' });
      puff(s.x, s.y);
    }

    // a little burst of text characters where he lands
    function puff(x, y) {
      if (still) return;
      for (let n = 0; n < 7; n++) {
        const c = document.createElement('span');
        c.className = 'puff';
        c.textContent = '·+*:.x'[n % 6];
        const a = Math.PI * (1.05 + n / 6 * 0.9);
        c.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.cos(a) * (26 + Math.random() * 22)).toFixed(0)}px;--dy:${(Math.sin(a) * (14 + Math.random() * 16)).toFixed(0)}px`;
        el.appendChild(c);
        c.addEventListener('animationend', () => c.remove());
      }
    }

    // one hop through the air, from where he is to (x, y)
    function arc(x, y, ms, height) {
      const x0 = +bob.dataset.x, y0 = +bob.dataset.y;
      if (x !== x0) { face = x < x0 ? -1 : 1; $('.bob-in', bob).style.setProperty('--face', face); }
      const top = Math.min(y0, y) - height, frames = [];
      for (let n = 0; n <= 12; n++) {
        const t = n / 12, px = x0 + (x - x0) * t, py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * top + t * t * y;
        frames.push({ transform: `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)` });
      }
      const anim = bob.animate(frames, { duration: ms, easing: 'cubic-bezier(.35,0,.65,1)' });
      // never wait on a stalled animation (a background tab can stop drawing frames)
      return Promise.race([anim.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms + 250))]).then(() => anim.cancel());
    }

    async function hopTo(k) {
      if (k < 0 || k >= rows.length) return;
      goal = k;
      if (busy) { queued = k; return; }
      busy = true;
      const small = innerWidth <= 900;
      if (still) land(k);
      else if (k === at) {
        await arc(+bob.dataset.x, +bob.dataset.y, 420, small ? 46 : 70);
        land(k);
      } else {
        // one hop per day crossed, quicker when he has far to go
        const dir = k > at ? 1 : -1, steps = Math.abs(k - at), ms = steps > 3 ? 210 : 290;
        for (let j = at + dir; ; j += dir) {
          const s = spot(j);
          await arc(s.x, s.y, ms, small ? 34 : 54);
          place(s.x, s.y);
          if (j === k) break;
          $('.bob-in', bob).animate([{ transform: 'scale(1.1,.88)' }, { transform: 'scale(1,1)' }], { duration: 120 });
        }
        land(k);
      }
      busy = false;
      if (queued >= 0) { const q = queued; queued = -1; hopTo(q); }
    }

    function wireBob() {
      // drag him around and drop him on a day; a tap without dragging makes him jump
      let drag = null;
      bob.addEventListener('pointerdown', (e) => {
        if (busy) return;
        e.preventDefault();
        const r = el.getBoundingClientRect();
        drag = { id: e.pointerId, ox: e.clientX - r.left - +bob.dataset.x, oy: e.clientY - r.top - +bob.dataset.y, moved: 0, sx: e.clientX, sy: e.clientY };
        try { bob.setPointerCapture(e.pointerId); } catch (_) {}
        bob.classList.add('held');
      });
      bob.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const r = el.getBoundingClientRect();
        drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
        if (drag.moved > 6) place(e.clientX - r.left - drag.ox, e.clientY - r.top - drag.oy);
      });
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        bob.classList.remove('held');
        const moved = drag.moved; drag = null;
        if (moved <= 6) { hopTo(at); return; }
        // the day under him wins
        const x = +bob.dataset.x;
        let best = 0, bd = Infinity;
        cells().forEach((d, j) => { const m = Math.abs(spot(j).x - x); if (m < bd) { bd = m; best = j; } });
        busy = true; goal = best;
        const s = spot(best);
        arc(s.x, s.y, 300, 24).then(() => { busy = false; land(best); });
      };
      bob.addEventListener('pointerup', drop);
      bob.addEventListener('pointercancel', drop);
    }

    el.addEventListener('click', (e) => {
      const b = e.target.closest('.hop');
      if (b) hopTo(+b.dataset.k);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const k = Math.max(0, Math.min(rows.length - 1, (goal >= 0 ? goal : at) + (e.key === 'ArrowRight' ? 1 : -1)));
      hopTo(k);
      const b = $(`.hop[data-k="${k}"]`, el);
      if (b) b.focus({ preventScroll: true });
    });
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { dress(); if (!busy && at >= 0) { const s = spot(at); place(s.x, s.y); } }, 120); });

    // on phones, swipe the big card sideways for the next or previous day
    let sw = null;
    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; sw = e.target.closest('.item') && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (!sw) return;
      const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
      sw = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) hopTo(Math.max(0, Math.min(rows.length - 1, (goal >= 0 ? goal : at) + (dx < 0 ? 1 : -1))));
    }, { passive: true });

    function tick() {
      const now = new Date(), ti = (now.getDay() + 6) % 7;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ti);
      if (monday.toDateString() + ti !== shownFor) { render(); return; }   // past midnight: move the week on
      const t = $('.day.today', el);
      if (t) t.style.setProperty('--fill', ((now - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5).toFixed(4));
    }
    render();
    setInterval(tick, 60000);
  }

  /* ---------- shop ---------- */
  async function shopPage() {
    const wall = $('#wall'), filtersEl = $('#filters'), title = $('#title');
    wall.innerHTML = '<p class="msg">Loading…</p>';
    const list = await loadProducts(wall);
    if (!list) return;
    const count = (id) => (id === 'all' ? list.length : list.filter((p) => p.category === id).length);
    const cats = [{ id: 'all', label: 'Everything' }, ...S.CATEGORIES.filter((c) => count(c.id))];
    let active = new URLSearchParams(location.search).get('c') || 'all';
    if (!cats.some((c) => c.id === active)) active = 'all';

    function draw() {
      filtersEl.innerHTML = cats.map((c) => `<button type="button" data-c="${c.id}" aria-pressed="${c.id === active}">${c.label}<sup>${count(c.id)}</sup></button>`).join('');
      const shown = list.filter((p) => active === 'all' || p.category === active);
      const word = active === 'all' ? 'Shop' : catLabel(active);
      title.style.setProperty('--n', word.length);
      title.innerHTML = `${esc(word)}<sup>${shown.length}</sup>`;
      wall.innerHTML = shown.map((p) => item(p, '(max-width: 900px) 46vw, 30vw')).join('') || '<p class="msg">Nothing here right now.</p>';
      document.title = word + ' | Bungi x Bobby';
      markNav(active);
      wireShots(wall);
    }
    const linksEl = $('.nav .links');
    if (linksEl) linksEl.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-c]');
      if (!a || !cats.some((c) => c.id === a.dataset.c) || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      active = a.dataset.c;
      history.replaceState(null, '', shopUrl(active));
      draw();
      scrollTo({ top: 0, behavior: 'smooth' });
    });
    filtersEl.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.dataset.c === active) return;
      active = b.dataset.c;
      history.replaceState(null, '', shopUrl(active));
      draw();
    });
    draw();
  }

  /* ---------- product ---------- */
  function cleanHtml(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    doc.querySelectorAll('script,style,iframe,object,embed,form,img').forEach((n) => n.remove());
    doc.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || a.name === 'style' || (a.name === 'href' && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
    }));
    return doc.body.innerHTML;
  }

  async function productPage(root) {
    const handle = new URLSearchParams(location.search).get('id');
    const missing = '<p class="msg" style="padding:140px var(--pad)">We couldn’t find that product. <a href="/products.html">Back to the shop</a></p>';
    if (!handle) { root.innerHTML = missing; return; }
    root.innerHTML = '<p class="msg" style="padding:140px var(--pad)">Loading…</p>';
    let p;
    // The lookup takes several seconds to give up on a product that doesn't exist, so if the catalogue
    // (usually already saved in the browser) doesn't list this one, say so straight away.
    const unknown = S.products().then((list) => (list.some((o) => o.handle === handle) ? new Promise(() => {}) : Promise.reject(new Error('unknown'))), () => new Promise(() => {}));
    try { p = await Promise.race([S.product(handle), unknown]); } catch (_) { root.innerHTML = missing; return; }
    document.title = nice(p) + ' | Bungi x Bobby';

    const names = Object.keys(p.options);
    const first = p.variants.find((v) => v.available) || p.variants[0];
    const sel = {};
    names.forEach((n) => (sel[n] = first.options[n]));
    let qty = 1, shot = 0, note = '', shownMain = '', shownSet = '';
    const desc = p.descriptionHtml ? cleanHtml(p.descriptionHtml) : (p.description ? '<p>' + esc(p.description) + '</p>' : '');
    const hasStock = (name, value) => p.variants.some((v) => v.available && v.options[name] === value &&
      names.every((n) => n === name || v.options[n] === sel[n]));

    root.innerHTML = `<div class="pdp"><div class="stage"><div id="main"></div><div class="thumbs" id="thumbs"></div></div><div class="info" id="info"></div></div>
      <section class="more" id="more" hidden><h2>More from the shop</h2><div class="wall four" id="more-wall"></div></section>`;
    const mainEl = $('#main', root), thumbsEl = $('#thumbs', root), infoEl = $('#info', root);

    // The photo only redraws when it actually changes, so picking a size doesn't replay it.
    function drawStage(from) {
      const imgs = S.imagesForColor(p, sel.Color).slice(0, 12);
      if (shot >= imgs.length) shot = 0;
      const set = imgs.join('|');
      if (set !== shownSet) {
        shownSet = set;
        thumbsEl.innerHTML = imgs.length > 1 ? imgs.map((u, i) => `<button type="button" data-shot="${i}" aria-label="Photo ${i + 1}"><img src="${esc(sized(u, 160))}" alt="" loading="lazy" decoding="async" crossorigin="anonymous"></button>`).join('') : '';
      }
      thumbsEl.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === shot)));
      const main = imgs[shot] || p.image;
      if (main === shownMain) return;
      shownMain = main;
      mainEl.innerHTML = `<span class="shot"><img src="${esc(sized(main, 900))}" srcset="${srcset(main, [480, 720, 900, 1200, 1600])}" sizes="(max-width: 900px) 92vw, 50vw" alt="${esc(nice(p))}${sel.Color ? ', ' + esc(sel.Color) : ''}" crossorigin="anonymous"></span>`;
      develop($('.shot', mainEl), { url: main, from: from || null, min: from ? 220 : 420 });
    }

    // Over the photo, the cursor carries a round window that shows it in characters.
    if (canHover && !still) {
      let lens = null, ring = null;
      const move = (e) => {
        const shotEl = $('.shot', mainEl);
        if (!shotEl || !shotEl.classList.contains('done')) return;
        if (!lens || !lens.isConnected) {
          const a = ascii($('img', shotEl), shotEl.clientWidth, shotEl.clientHeight, '#0a2f8c');
          if (!a) return;
          lens = a.cv; lens.className = 'lens'; shotEl.appendChild(lens);
          ring = document.createElement('span'); ring.className = 'lens-ring'; shotEl.appendChild(ring);
        }
        const r = lens.getBoundingClientRect(), lx = (e.clientX - r.left).toFixed(0), ly = (e.clientY - r.top).toFixed(0);
        lens.style.clipPath = `circle(118px at ${lx}px ${ly}px)`;
        ring.style.transform = `translate3d(${lx}px,${ly}px,0)`;
      };
      mainEl.addEventListener('pointermove', move);
      mainEl.addEventListener('pointerleave', () => { if (lens) lens.remove(); if (ring) ring.remove(); lens = ring = null; });
    }

    function drawInfo() {
      const v = S.findVariant(p, sel);
      const price = v ? v.price : p.price, base = v ? v.basePrice : p.basePrice;
      const openDesc = !$('details.desc', infoEl) || $('details.desc', infoEl).open;
      infoEl.innerHTML = `
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/products.html">Shop</a>${p.category !== 'other' ? `<span>/</span><a href="${shopUrl(p.category)}">${catLabel(p.category)}</a>` : ''}</nav>
        <h1>${nm(p)}</h1>
        <p class="price">${p.sale ? `<s>${S.money(base)}</s>` : ''}<span>${S.money(price)}</span>${p.sale ? `<span class="off">${p.sale}% off</span>` : ''}</p>
        ${names.map((n) => `<fieldset><legend>${esc(n)} <b>${esc(sel[n])}</b></legend><div class="opts">
          ${p.options[n].map((val) => `<button type="button" data-opt="${esc(n)}" data-val="${esc(val)}" aria-pressed="${sel[n] === val}" class="${hasStock(n, val) ? '' : 'out'}">${esc(val)}</button>`).join('')}
        </div></fieldset>`).join('')}
        <div class="buy">
          <div class="qty"><button type="button" data-q="-1" aria-label="Fewer">−</button><span>${qty}</span><button type="button" data-q="1" aria-label="More">+</button></div>
          <button type="button" class="btn" id="add" ${v && v.available ? '' : 'disabled'}>${v ? (v.available ? 'Add to bag' : 'Sold out') : 'Unavailable'}</button>
        </div>
        <p class="status" id="status" role="status">${note}</p>
        ${desc ? `<details class="desc"${openDesc ? ' open' : ''}><summary>Details</summary><div class="desc-body">${desc}</div></details>` : ''}
        <ul class="facts"><li>Each piece is made to order.</li><li>First order? <b>BUNGIXBOBBY</b> takes 10% off at checkout.</li></ul>`;
    }

    S.products().then((list) => {
      const rest = list.filter((o) => o.handle !== p.handle);
      const others = [...rest.filter((o) => o.category === p.category), ...rest.filter((o) => o.category !== p.category)].slice(0, 4);
      if (!others.length) return;
      $('#more', root).hidden = false;
      $('#more-wall', root).innerHTML = others.map((o) => item(o, '(max-width: 900px) 46vw, 22vw')).join('');
      wireShots($('#more-wall', root));
    }).catch(() => {});

    root.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-opt]');
      const th = e.target.closest('[data-shot]');
      const q = e.target.closest('[data-q]');
      if (opt) { sel[opt.dataset.opt] = opt.dataset.val; if (opt.dataset.opt === 'Color') shot = 0; note = ''; drawInfo(); drawStage(); return; }
      if (th) { shot = Number(th.dataset.shot); drawStage($('img', th)); return; }
      if (q) { qty = Math.max(1, Math.min(20, qty + Number(q.dataset.q))); drawInfo(); return; }
      if (e.target.closest('#add')) {
        const v = S.findVariant(p, sel);
        if (!v || !v.available) return;
        S.cart.add(p, v, qty);
        note = 'Added to your bag. <a href="/cart.html">View bag</a>';
        $('#status', root).innerHTML = note;
      }
    });
    drawInfo();
    drawStage();
  }

  /* ---------- bag: a till receipt ---------- */
  function cartPage(root) {
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const head = `<a class="brand" href="/"><span class="mark" aria-hidden="true"></span><span>bungi<span class="x">×</span>bobby</span></a><p class="date">${today}</p><hr>`;
    function draw() {
      const items = S.cart.items;
      if (!items.length) {
        root.innerHTML = `<div class="receipt">${head}<p class="empty">Nothing in here yet.</p></div>
          <aside class="bag-side"><h1 class="giant" style="--n:3">Bag<sup>0</sup></h1><p class="note">Your bag is empty.</p><a class="btn" href="/products.html">Go to the shop <span class="arrow">→</span></a></aside>`;
        return;
      }
      root.innerHTML = `<div class="receipt">${head}
          <ul>${items.map((i) => `<li class="line" data-id="${esc(i.id)}">
            <a href="${i.handle ? productUrl(i.handle) : '/products.html'}"><img src="${esc(sized(i.image, 160))}" alt="" decoding="async"></a>
            <div>
              <a class="line-name" href="${i.handle ? productUrl(i.handle) : '/products.html'}">${esc(i.title)}</a>
              <span class="line-var">${esc(i.variant || '')}</span>
              <span class="qty"><button type="button" data-q="-1" aria-label="Fewer">−</button><span>${i.quantity}</span><button type="button" data-q="1" aria-label="More">+</button></span>
              <button type="button" class="remove" data-remove>Remove</button>
            </div>
            <span class="line-price">${S.money(i.price * i.quantity)}</span>
          </li>`).join('')}</ul>
          <hr>
          ${S.cart.savings > 0 ? `<p class="tot"><span>Before discount</span><span>${S.money(S.cart.subtotal + S.cart.savings)}</span></p><p class="tot save"><span>You save</span><span>−${S.money(S.cart.savings)}</span></p>` : ''}
          <p class="tot big"><span>Subtotal</span><span>${S.money(S.cart.subtotal)}</span></p>
          <p class="small">Shipping and tax are added at checkout.</p>
        </div>
        <aside class="bag-side">
          <h1 class="giant" style="--n:3">Bag<sup>${S.cart.count}</sup></h1>
          <p class="total">${S.money(S.cart.subtotal)}</p>
          ${S.cart.savings > 0 ? `<p class="save">You save ${S.money(S.cart.savings)}</p>` : ''}
          <p class="note">Shipping and tax are added at checkout. First order? <b>BUNGIXBOBBY</b> takes 10% off.</p>
          <button type="button" class="btn" id="checkout">Checkout <span class="arrow">→</span></button>
          <p class="msg" id="checkout-error" role="alert"></p>
        </aside>`;
    }

    root.addEventListener('click', async (e) => {
      const line = e.target.closest('.line');
      const q = e.target.closest('[data-q]');
      if (line && q) { const it = S.cart.items.find((i) => i.id === line.dataset.id); if (it) S.cart.setQuantity(it.id, it.quantity + Number(q.dataset.q)); return; }
      if (line && e.target.closest('[data-remove]')) { S.cart.remove(line.dataset.id); return; }
      const btn = e.target.closest('#checkout');
      if (!btn) return;
      btn.disabled = true;
      btn.textContent = 'Starting checkout…';
      try {
        location.href = await S.cart.checkoutUrl();
      } catch (err) {
        $('#checkout-error', root).textContent = err.message || 'Checkout could not be started. Please try again.';
        btn.disabled = false;
        btn.innerHTML = 'Checkout <span class="arrow">→</span>';
      }
    });
    S.cart.onChange(draw);
    draw();
  }

  const page = document.body.dataset.page;
  document.querySelectorAll(`.nav .links a[data-p="${page}"]`).forEach((a) => a.setAttribute('aria-current', 'page'));
  // "Copy" buttons (the email address on the about page)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b || !navigator.clipboard) return;
    navigator.clipboard.writeText(b.dataset.copy).then(() => {
      b.textContent = 'Copied';
      setTimeout(() => { b.textContent = 'Copy'; }, 1600);
    }).catch(() => {});
  });
  // Bobbyz Wrld: the game's own Bobby model (a small .glb exported from Unreal), drawn live with WebGL
  // so he can be turned all the way round. Flat colours and hard facets, like the game. If anything
  // fails (no WebGL, file missing) the still picture stays.
  async function spinPage() {
    const fig = $('.spin');
    if (!fig || !fig.dataset.model) return;
    const still0 = $('img', fig);
    try {
      const buf = await (await fetch(fig.dataset.model)).arrayBuffer();
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a glb');
      let off = 12, json = null, bin = null;
      while (off < buf.byteLength) {
        const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
        if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
        else if (type === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
        off += 8 + len;
      }
      const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
      const TYPE = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
      const read = (k) => {
        const a = json.accessors[k], v = json.bufferViews[a.bufferView], T = TYPE[a.componentType];
        const o = (v.byteOffset || 0) + (a.byteOffset || 0), n = a.count * SIZE[a.type];
        return new T(bin.slice(o, o + n * T.BYTES_PER_ELEMENT));
      };
      // one buffer for every part: position (3) + colour (3) per vertex
      const verts = [], index = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      json.meshes.forEach((mesh) => mesh.primitives.forEach((pr) => {
        const pos = read(pr.attributes.POSITION), base = verts.length / 6;
        const mat = json.materials[pr.material] || {}, col = (mat.pbrMetallicRoughness || {}).baseColorFactor || [0.8, 0.8, 0.8, 1];
        for (let k = 0; k < pos.length; k += 3) {
          verts.push(pos[k], pos[k + 1], pos[k + 2], col[0], col[1], col[2]);
          for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k + a]); hi[a] = Math.max(hi[a], pos[k + a]); }
        }
        const ix = pr.indices != null ? read(pr.indices) : Array.from({ length: pos.length / 3 }, (_, k) => k);
        for (let k = 0; k < ix.length; k++) index.push(base + ix[k]);
      }));
      if (!index.length || verts.length / 6 > 65535) throw new Error('unexpected model');
      const centre = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
      const radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;

      const cv = document.createElement('canvas');
      const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
      if (!gl || !gl.getExtension('OES_standard_derivatives')) throw new Error('no webgl');
      const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec3 p;attribute vec3 c;uniform vec3 mid;uniform float yaw,tilt,asp,dist,f;varying vec3 v;varying vec3 col;
        void main(){vec3 q=p-mid;float cy=cos(yaw),sy=sin(yaw);q=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);
          float ct=cos(tilt),st=sin(tilt);q=vec3(q.x,q.y*ct-q.z*st,q.y*st+q.z*ct);v=q;col=c;
          float z=dist-q.z,n=dist*.3,fa=dist*2.;gl_Position=vec4(q.x*f/asp,q.y*f,(fa+n)/(fa-n)*z-2.*fa*n/(fa-n),z);}`));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#extension GL_OES_standard_derivatives : enable
        precision highp float;varying vec3 v;varying vec3 col;
        void main(){vec3 n=normalize(cross(dFdx(v),dFdy(v)));
          float key=max(dot(n,normalize(vec3(-.5,.75,.55))),0.),fill=max(dot(n,normalize(vec3(.7,.15,.5))),0.);
          vec3 lin=col*(.42+1.05*key+.3*fill)+vec3(.012)*key;
          gl_FragColor=vec4(pow(clamp(lin,0.,1.),vec3(1./2.2)),1.);}`));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link failed');
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
      const aP = gl.getAttribLocation(prog, 'p'), aC = gl.getAttribLocation(prog, 'c');
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, 24, 12);
      const U = (n) => gl.getUniformLocation(prog, n);
      const fov = 0.26, f = 1 / Math.tan(fov), dist = radius / Math.sin(fov) * 0.78;
      gl.uniform3fv(U('mid'), centre); gl.uniform1f(U('tilt'), 0.16); gl.uniform1f(U('dist'), dist); gl.uniform1f(U('f'), f);
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);

      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', still0.alt + '. Drag, or use the left and right arrow keys, to turn him.');
      cv.tabIndex = 0;
      fig.insertBefore(cv, fig.firstChild);

      let yaw = 1.05, vel = 0, held = false, lastX = 0, touched = -1e9, seen = true, raf = 0, last = 0;
      const draw = () => {
        const w = Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2)), h = Math.round(cv.clientHeight * Math.min(devicePixelRatio || 1, 2));
        if (!w || !h) return;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h);
        gl.uniform1f(U('asp'), w / h); gl.uniform1f(U('yaw'), yaw);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      };
      const tick = (now) => {
        raf = 0;
        const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
        const idle = now - touched > 2600;
        if (!held) {
          if (Math.abs(vel) > 0.02) { yaw += vel * dt; vel *= Math.pow(0.04, dt); }   // coasts after a flick
          else if (idle && !still) yaw += 0.32 * dt;                                    // then turns slowly by himself
        }
        draw();
        if (seen && !document.hidden && (held || Math.abs(vel) > 0.02 || !still)) raf = requestAnimationFrame(tick);
      };
      const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      cv.addEventListener('pointerdown', (e) => {
        held = true; lastX = e.clientX; vel = 0; touched = performance.now();
        fig.classList.add('turning');
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        wake();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!held) return;
        const dx = e.clientX - lastX; lastX = e.clientX;
        const turn = dx / Math.max(120, cv.clientWidth) * 3.6;   // a little over half a turn per width dragged
        yaw += turn; vel = turn * 60; touched = performance.now();
      });
      const drop = () => { held = false; touched = performance.now(); fig.classList.remove('turning'); wake(); };
      cv.addEventListener('pointerup', drop);
      cv.addEventListener('pointercancel', drop);
      cv.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        yaw += e.key === 'ArrowLeft' ? -0.26 : 0.26; vel = 0; touched = performance.now(); e.preventDefault(); wake();
      });
      if ('IntersectionObserver' in window) new IntersectionObserver((en) => { seen = en[0].isIntersecting; if (seen) wake(); }).observe(cv);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
      addEventListener('resize', wake);
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cv.remove(); fig.classList.remove('ready'); });
      const deg = $('.deg', fig);
      if (deg) deg.hidden = false;
      fig.classList.add('ready');
      fig.spin = { set: (a) => { yaw = a; touched = performance.now(); draw(); }, get: () => yaw };
      draw(); wake();
    } catch (_) { /* keep the still picture */ }
  }
  if (page === 'game') spinPage();
  if (page === 'home') homePage();
  if (page === 'shop') shopPage();
  if (page === 'product') productPage($('#product'));
  if (page === 'cart') cartPage($('#cart'));
})();
