/* Bobbymas winner reveal: a 9:16 video drawn on a canvas.
   HQ picks the winner (crypto-random); this only animates the result and records it.
   BobbyReel.open({ day, total, names, winner, rescue, sample })
     names  : strings that scroll past in the reel (already masked by HQ)
     winner : what to reveal, e.g. "@handle" or "Sam K."
     rescue : today's rescue name, or ''
     sample : true for the preview with made-up names */
(function () {
  const W = 1080, H = 1920, DUR = 14.5;
  const C = { pine: '#0b3d2c', pine2: '#145a3f', deep: '#06281c', red: '#c41f37', redD: '#8e1023', gold: '#f5c451', goldD: '#c9962a', cream: '#fff8ea', soft: '#d3e6db' };
  const FONT = '"Bricolage Grotesque", "Inter Tight", system-ui, sans-serif', BODY = '"Inter Tight", system-ui, sans-serif';

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeOutBack = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

  function fitText(ctx, text, font, max, start) {
    let s = start; ctx.font = `800 ${s}px ${font}`;
    while (ctx.measureText(text).width > max && s > 30) { s -= 4; ctx.font = `800 ${s}px ${font}`; }
    return s;
  }
  function pill(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function makeScene(o, imgs) {
    const total = o.total || o.names.length;
    // reel: random names, then the winner in the slot it stops on
    // reel: every other name once, in a shuffled order, then round again; the winner sits in the slot it stops on
    const REEL = 46, W0 = REEL - 3;
    let names = [...new Set(o.names)].filter((x) => x !== o.winner); if (!names.length) names = [o.winner];
    for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + o.day * 31) * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    const strip = Array.from({ length: REEL }, (_, i) => (i === W0 ? o.winner : names[(i < W0 ? i : i - 1) % names.length]));
    const confetti = Array.from({ length: 140 }, (_, i) => ({
      x: W / 2 + (rnd(i) - .5) * 160, vx: (rnd(i + 9) - .5) * 1500, vy: -900 - rnd(i + 3) * 1300,
      rot: rnd(i + 5) * 6, vr: (rnd(i + 7) - .5) * 14, c: [C.red, C.gold, C.cream, '#2fae6b', C.goldD][i % 5], w: 14 + rnd(i + 2) * 18, cookie: i % 9 === 0,
    }));

    return function draw(ctx, t) {
      // ---- background: pine, slow light, snow ----
      const g = ctx.createRadialGradient(W / 2, H * .42, 80, W / 2, H * .5, H * .8);
      g.addColorStop(0, '#1f7a52'); g.addColorStop(.45, C.pine); g.addColorStop(1, '#03170f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = .1; ctx.translate(W / 2, H * .42); ctx.rotate(t * .08);
      for (let i = 0; i < 18; i++) { ctx.rotate(Math.PI / 9); ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70, -1400); ctx.lineTo(70, -1400); ctx.fill(); }
      ctx.restore();
      for (let i = 0; i < 90; i++) {
        const sp = 60 + rnd(i) * 120, x = (rnd(i + 1) * W + Math.sin(t * .8 + i) * 30) % W, y = (rnd(i + 2) * H + t * sp) % H, r = 2 + rnd(i + 4) * 5;
        ctx.globalAlpha = .25 + rnd(i + 6) * .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---- 1. title (0 - 3.2s) ----
      const tIn = easeOutBack(seg(t, .1, .9)), tOut = seg(t, 2.9, 3.4);
      if (t < 3.5) {
        ctx.save(); ctx.globalAlpha = 1 - tOut; ctx.translate(W / 2, 640 - tOut * 120); ctx.scale(.6 + .4 * tIn, .6 + .4 * tIn);
        ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.font = `800 54px ${BODY}`; ctx.letterSpacing = '10px';
        ctx.fillText('THE 12 DAYS OF', 0, -150); ctx.letterSpacing = '0px';
        ctx.fillStyle = C.cream; ctx.font = `800 196px ${FONT}`; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowOffsetY = 10; ctx.fillText('Bobbymas', 0, 40); ctx.shadowColor = 'transparent';
        const pIn = easeOutBack(seg(t, .7, 1.3)); ctx.scale(pIn, pIn);
        ctx.fillStyle = C.red; pill(ctx, -230, 110, 460, 104, 52); ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.stroke();
        ctx.fillStyle = C.cream; ctx.font = `800 56px ${BODY}`; ctx.fillText(`DAY ${o.day} OF 12`, 0, 182);
        ctx.restore();
        // count
        const cIn = seg(t, 1.3, 2.4);
        ctx.save(); ctx.globalAlpha = clamp(cIn * 3) * (1 - tOut); ctx.textAlign = 'center';
        ctx.fillStyle = C.cream; ctx.font = `800 150px ${FONT}`;
        ctx.fillText(Math.round(easeOut(cIn) * total).toLocaleString(), W / 2, 1120);
        ctx.fillStyle = C.soft; ctx.font = `600 50px ${BODY}`;
        ctx.fillText(o.mode === 'rescue' ? (!o.drawn ? 'rescues, one a day' : total === 1 ? 'rescue in today\u2019s draw' : 'rescues in today\u2019s draw') : (total === 1 ? 'person in today\u2019s draw' : 'people in today\u2019s draw'), W / 2, 1195);
        ctx.restore();
      }
      // Bobby peeking from the bottom the whole time
      if (imgs.bobby) {
        const pop = easeOutBack(seg(t, .3, 1.1)), jump = t > 9.2 ? Math.abs(Math.sin((t - 9.2) * 5)) * 40 * Math.max(0, 1 - (t - 9.2) / 3) : 0;
        // tucked into the bottom-right corner (the photo is cut off on his right), looking up at the text
        const bw = 640, bh = bw * imgs.bobby.height / imgs.bobby.width;
        ctx.drawImage(imgs.bobby, W - bw + 14, H - bh * .64 * pop + 30 - jump, bw, bh);
      }

      // ---- 2. reel (3.2 - 9.0s) ----
      if (t > 3.1 && t < 9.4) {
        const a = seg(t, 3.1, 3.5) * (1 - seg(t, 9.0, 9.4));
        const p = seg(t, 3.4, 8.6), pos = (1 - Math.pow(1 - p, 2.2)) * (REEL - 3);
        const speed = 2.2 * Math.pow(1 - p, 1.2) * (REEL - 3) / 5.2;
        const cx = W / 2, cy = 860, rowH = 150, bw = 900, bh = 620;
        ctx.save(); ctx.globalAlpha = a;
        ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.font = `800 52px ${BODY}`; ctx.letterSpacing = '8px';
        ctx.fillText(p < 1 ? (o.mode === 'rescue' && !o.drawn ? 'TODAY\u2019S RESCUE IS\u2026' : 'DRAWING\u2026') : (o.mode === 'rescue' ? 'TODAY\u2019S RESCUE' : 'TODAY\u2019S WINNER'), cx, cy - bh / 2 - 60); ctx.letterSpacing = '0px';
        ctx.fillStyle = 'rgba(3,23,15,.72)'; pill(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 48); ctx.fill();
        ctx.strokeStyle = C.goldD; ctx.lineWidth = 6; ctx.stroke();
        ctx.save(); pill(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 48); ctx.clip();
        if (speed > .6) ctx.filter = `blur(${Math.min(9, speed * 1.4).toFixed(1)}px)`;
        const base = Math.floor(pos), frac = pos - base;
        for (let k = -3; k <= 3; k++) {
          const idx = base + k; if (idx < 0 || idx >= REEL) continue;
          const y = cy + (k - frac) * rowH, d = Math.abs(y - cy) / (bh / 2);
          ctx.globalAlpha = a * clamp(1 - d * .8);
          const isW = idx === REEL - 3 && p >= 1;
          ctx.fillStyle = isW ? C.gold : C.cream;
          const s = fitText(ctx, strip[idx], FONT, bw - 120, 96); ctx.font = `800 ${s}px ${FONT}`;
          ctx.fillText(strip[idx], cx, y + s * .35);
        }
        ctx.restore();
        // centre window
        ctx.strokeStyle = C.gold; ctx.lineWidth = 8; pill(ctx, cx - bw / 2 + 30, cy - rowH / 2, bw - 60, rowH, 30); ctx.stroke();
        ctx.fillStyle = C.red;
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + sx * (bw / 2 - 6), cy - 30); ctx.lineTo(cx + sx * (bw / 2 - 48), cy); ctx.lineTo(cx + sx * (bw / 2 - 6), cy + 30); ctx.fill(); }
        ctx.restore();
      }

      // ---- 3. reveal (8.8s - end) ----
      if (t > 8.8) {
        const flash = 1 - seg(t, 8.8, 9.3);
        const r = easeOutBack(seg(t, 9.0, 9.7));
        // confetti
        const ct = t - 8.9;
        for (const c of confetti) {
          const x = c.x + c.vx * ct * .55, y = 860 + c.vy * ct + 1100 * ct * ct;
          if (y > H + 60) continue;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + c.vr * ct);
          if (c.cookie && imgs.cookie) ctx.drawImage(imgs.cookie, -32, -25, 64, 50);
          else { ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2); }
          ctx.restore();
        }
        if (t > 9.0) {
          ctx.save(); ctx.translate(W / 2, 820); ctx.scale(r, r); ctx.textAlign = 'center';
          // ribbon
          const resc = o.mode === 'rescue', rw = resc ? 820 : 600;
          ctx.fillStyle = C.red; pill(ctx, -rw / 2, -330, rw, 110, 55); ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.stroke();
          ctx.fillStyle = C.cream; ctx.font = `800 ${resc ? 54 : 64}px ${BODY}`; ctx.letterSpacing = resc ? '9px' : '12px'; ctx.fillText(resc ? 'TODAY\u2019S RESCUE' : 'WINNER', 6, resc ? -256 : -252); ctx.letterSpacing = '0px';
          // name: one line if it fits big enough, otherwise two
          let lines = [o.winner], s = fitText(ctx, o.winner, FONT, 960, 150);
          if (s < 104 && o.winner.includes(' ')) {
            const wds = o.winner.split(' '); let best = null;
            for (let i = 1; i < wds.length; i++) { const L = [wds.slice(0, i).join(' '), wds.slice(i).join(' ')]; const sz = Math.min(...L.map((x) => fitText(ctx, x, FONT, 960, 130))); if (!best || sz > best[1]) best = [L, sz]; }
            if (best[1] > s) { lines = best[0]; s = best[1]; }
          }
          ctx.font = `800 ${s}px ${FONT}`; const lh = s * 1.02, y0 = -(lines.length - 1) * lh / 2 - (lines.length - 1) * 20;
          ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowOffsetY = 10; ctx.fillStyle = C.gold; lines.forEach((ln, i) => ctx.fillText(ln, 0, y0 + i * lh)); ctx.shadowColor = 'transparent';
          const below = y0 + (lines.length - 1) * lh;
          if (resc) {
            ctx.fillStyle = C.cream; ctx.font = `700 54px ${BODY}`; ctx.fillText('gets today\u2019s Bobbymas donation', 0, below + 110);
            ctx.fillStyle = C.soft; ctx.font = `600 42px ${BODY}`; ctx.fillText('$50 + a share of 10% of merch sales', 0, below + 186);
            if (o.handle) { ctx.fillStyle = C.gold; ctx.font = `700 46px ${BODY}`; ctx.fillText(o.handle, 0, below + 258); }
          } else {
            ctx.fillStyle = C.cream; ctx.font = `700 56px ${BODY}`; ctx.fillText('Check your DMs \uD83C\uDF81', 0, 110);
            ctx.fillStyle = C.soft; ctx.font = `600 44px ${BODY}`;
            ctx.fillText(`Day ${o.day} of 12 \u00B7 any piece + mystery item ${String(o.day).padStart(2, '0')}/12`, 0, 190);
            if (o.rescue) { ctx.fillStyle = C.gold; ctx.font = `700 44px ${BODY}`; ctx.fillText(`Today\u2019s rescue: ${o.rescue}`, 0, 262); }
          }
          ctx.restore();
        }
        // footer
        const fIn = seg(t, 11.2, 11.8);
        if (fIn > 0) {
          ctx.save(); ctx.globalAlpha = fIn; ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(3,23,15,.8)'; pill(ctx, 90, 1250, W - 180, 150, 40); ctx.fill();
          ctx.fillStyle = C.cream; ctx.font = `700 50px ${BODY}`;
          ctx.fillText(o.day < 12 ? (o.mode === 'rescue' ? 'Next rescue tomorrow, 3pm ET' : 'Next draw tomorrow, 3pm ET') : 'That\u2019s all 12. Thank you!', W / 2, 1316);
          ctx.fillStyle = C.gold; ctx.font = `700 44px ${BODY}`;
          ctx.fillText(o.day < 12 ? 'Enter free at bobbytherabbit.com' : 'bobbytherabbit.com', W / 2, 1374);
          ctx.restore();
        }
        if (flash > 0) { ctx.fillStyle = `rgba(255,248,234,${flash * .85})`; ctx.fillRect(0, 0, W, H); }
      }

      if (o.sample) {
        ctx.save(); ctx.fillStyle = 'rgba(196,31,55,.92)'; pill(ctx, 40, 40, 330, 76, 38); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 40px ${BODY}`; ctx.textAlign = 'center'; ctx.fillText('SAMPLE', 205, 92); ctx.restore();
      }
    };
  }

  function pickType() {
    const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return types.find((x) => window.MediaRecorder && MediaRecorder.isTypeSupported(x)) || '';
  }

  async function open(o) {
    await Promise.all([document.fonts.load(`800 100px "Bricolage Grotesque"`), document.fonts.load(`700 40px "Inter Tight"`), document.fonts.load(`800 40px "Inter Tight"`)]).catch(() => {});
    const [bobby, cookie] = await Promise.all([img('/assets/bobby/bobby-lookup.webp'), img('/assets/cookie.png')]);
    const draw = makeScene(o, { bobby, cookie });

    const wrap = document.createElement('div');
    wrap.className = 'reel-modal';
    wrap.innerHTML = `<div class="reel-box">
      <canvas width="${W}" height="${H}"></canvas>
      <div class="reel-side">
        <h3>${o.sample ? 'Preview (sample names)' : `Day ${o.day} ${o.mode === 'rescue' ? 'rescue' : 'reveal'} video`}</h3>
        <p class="small muted">${o.sample ? 'Made-up names, nobody is drawn. Draw for real at 3pm and this button makes the real one.' : (o.mode === 'rescue' ? 'Reveals the rescue saved for this day. The reel scrolls through the other rescues in the draw.' : 'Uses the winner HQ already drew. Other names in the reel are partly hidden.')}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn" data-k="play">Play</button>
          <button class="btn pri" data-k="rec">Record &amp; download</button>
          <button class="btn" data-k="close">Close</button>
        </div>
        <p class="small muted" data-k="msg" style="margin-top:10px">1080 \u00D7 1920, about ${Math.round(DUR)} seconds, no sound so you can add music in Instagram.</p>
      </div></div>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d'), msg = wrap.querySelector('[data-k=msg]');
    let raf = 0, start = 0, rec = null;
    const frame = (now) => { const t = (now - start) / 1000; draw(ctx, Math.min(t, DUR)); if (t < DUR) raf = requestAnimationFrame(frame); else stop(); };
    const play = () => { cancelAnimationFrame(raf); start = performance.now(); raf = requestAnimationFrame(frame); };
    const stop = () => { if (rec && rec.state === 'recording') rec.stop(); };
    draw(ctx, 9.9);
    wrap.querySelector('[data-k=play]').onclick = play;
    wrap.querySelector('[data-k=close]').onclick = () => { cancelAnimationFrame(raf); stop(); wrap.remove(); };
    wrap.querySelector('[data-k=rec]').onclick = () => {
      const type = pickType(); if (!type) { msg.textContent = 'This browser can\u2019t record video. Try Chrome or Safari, or screen-record the preview.'; return; }
      const chunks = []; rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 12e6 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm', blob = new Blob(chunks, { type: type.split(';')[0] });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = `bobbymas-day${String(o.day).padStart(2, '0')}-${o.mode === 'rescue' ? 'rescue' : 'winner'}${o.sample ? '-sample' : ''}.${ext}`; a.click();
        msg.textContent = ext === 'mp4' ? 'Saved an MP4. Ready for Instagram.' : 'Saved a WebM (this browser can\u2019t make MP4). Instagram needs MP4: open it in Chrome or Safari and record again, or convert it.';
      };
      rec.start(); msg.textContent = 'Recording\u2026 keep this tab open until it finishes.'; play();
    };
  }
  window.BobbyReel = { open, _make: makeScene };
})();
