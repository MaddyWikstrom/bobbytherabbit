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
  // Display names: drop filler words, even out the capitals ("t-shirt" / "T-Shirt" both come from Shopify)
  const nice = (p) => p.name.replace(/\b(unisex|organic)\b\s*/gi, '').replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase()).replace(/\bt-?shirt/gi, 'T-Shirt');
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
  const markNav = (cat) => document.querySelectorAll('.nav .links a[data-c]').forEach((a) => {
    if (a.dataset.c === cat) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  /* ---------- product photos, drawn in characters until the real photo has arrived ---------- */
  const RAMP = ' .:-=+*o#%@';
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const FG = [255, 255, 255], SH = [143, 178, 255], AC = [253, 145, 204], PK = [150, 62, 128], DK0 = [3, 15, 54], DK1 = [38, 78, 178], DIM = [22, 62, 160];

  // src: a loaded, CORS-clean image. Returns { cv, opaque } or null if the pixels can't be read.
  function ascii(src, w, h, fill) {
    if (!w || !h || !src.naturalWidth) return null;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const fs = w < 240 ? 5 : w < 480 ? 6.2 : 7.4, cw = fs * 0.62;
    const cols = Math.max(8, Math.round(w / cw)), rows = Math.max(8, Math.round(h / fs));
    const o = document.createElement('canvas');
    o.width = cols; o.height = rows;
    const x = o.getContext('2d', { willReadFrequently: true });
    const k = Math.min(w / src.naturalWidth, h / src.naturalHeight);
    const dw = src.naturalWidth * k / w * cols, dh = src.naturalHeight * k / h * rows;
    x.imageSmoothingQuality = 'high';
    let d;
    try { x.drawImage(src, (cols - dw) / 2, (rows - dh) / 2, dw, dh); d = x.getImageData(0, 0, cols, rows).data; } catch (_) { return null; }
    const mid = (Math.floor(rows / 2) * cols) * 4;
    const opaque = d[mid + 3] > 200 && d[mid + (cols - 1) * 4 + 3] > 200 && d[(Math.floor(cols / 2)) * 4 + 3] > 200;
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
    return { cv, opaque };
  }

  // shot: a .shot element holding the real <img>. o.url: the photo. o.from: an already-loaded small image to draw from.
  function develop(shot, o) {
    const img = $('img', shot);
    if (!img) return;
    if (still) { shot.classList.add('done'); return; }
    let t0 = 0, drawn = false, loaded = img.complete && img.naturalWidth > 0, gone = false;
    const finish = () => {
      if (gone || !shot.isConnected) return;
      gone = true;
      shot.classList.add('dev');
      setTimeout(() => { const c = $('canvas', shot); if (c) c.remove(); shot.classList.add('done'); }, 820);
    };
    const go = () => { if (drawn && loaded) setTimeout(finish, Math.max(0, (o.min || 420) - (performance.now() - t0))); };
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

  const shotHtml = (url, sizes, alt) => `<span class="shot" data-src="${esc(url)}"><img src="${esc(sized(url, 720))}" srcset="${srcset(url, [360, 480, 720, 960, 1280])}" sizes="${sizes}" alt="${esc(alt || '')}" loading="lazy" decoding="async" crossorigin="anonymous"></span>`;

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

  const item = (p, sizes, attrs = '') => `<a class="item"${attrs} href="${productUrl(p.handle)}">${shotHtml(p.image, sizes)}${p.sale ? `<span class="tag">−${p.sale}%</span>` : ''}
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
    // two from each type, so the page shows the range; the shop has the rest
    const picks = [];
    S.CATEGORIES.forEach((c) => picks.push(...list.filter((p) => p.category === c.id).slice(0, 2)));
    if (!picks.length) picks.push(...list.slice(0, 8));
    el.innerHTML = picks.map((p) => item(p, '(max-width: 900px) 46vw, 32vw', ` data-cat="${p.category}"`)).join('');
    const n = $('#all-n');
    if (n) n.textContent = list.length;
    wireShots(el);
    stage.measure();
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
  if (page === 'home') homePage();
  if (page === 'shop') shopPage();
  if (page === 'product') productPage($('#product'));
  if (page === 'cart') cartPage($('#cart'));
})();
