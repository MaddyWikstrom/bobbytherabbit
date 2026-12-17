/* Bobbymas winner reveal: a 9:16 video drawn on a canvas.
   HQ picks the winner (crypto-random); this only animates the result and records it.
   BobbyReel.open({ day, total, names, winner, rescue, sample })
   or, for several days in one video: BobbyReel.open({ picks: [{ day, winner, names, handle }, ...], total, mode, drawn, sample })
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
    // one pick per day; a single-day video is just one pick
    const picks = o.picks && o.picks.length ? o.picks : [{ day: o.day, winner: o.winner, names: o.names, handle: o.handle }];
    const multi = picks.length > 1, resc = o.mode === 'rescue';
    const day0 = picks[0].day, dayN = picks[picks.length - 1].day, pad = (d) => String(d).padStart(2, '0');
    const total = o.total || picks[0].names.length;
    // reel: every other name once, in a shuffled order, then round again; the winner sits in the slot it stops on
    const REEL = 46, W0 = REEL - 3;
    const strips = picks.map((pk) => {
      let names = [...new Set(pk.names)].filter((x) => x !== pk.winner); if (!names.length) names = [pk.winner];
      for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + pk.day * 31) * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
      return Array.from({ length: REEL }, (_, i) => (i === W0 ? pk.winner : names[(i < W0 ? i : i - 1) % names.length]));
    });
    // timeline per pick: r0-r1 reel on screen, s0-s1 spin, f flash, c0-c1 reveal card
    const STEP = 5.6;
    const tl = picks.map((pk, k) => {
      if (!multi) return { r0: 3.1, r1: 9.4, s0: 3.4, s1: 8.6, f: 8.8, c0: 9.0, c1: Infinity };
      const B = 3.1 + k * STEP;
      return { r0: B, r1: B + 4.4, s0: B + .3, s1: B + 3.7, f: B + 3.9, c0: B + 4.1, c1: B + STEP };
    });
    const SUM = multi ? 3.1 + picks.length * STEP : Infinity;   // summary screen (multi only)
    const FOOT = multi ? SUM + 1.6 : 11.2;
    const confetti = Array.from({ length: 140 }, (_, i) => ({
      x: W / 2 + (rnd(i) - .5) * 160, vx: (rnd(i + 9) - .5) * 1500, vy: -900 - rnd(i + 3) * 1300,
      rot: rnd(i + 5) * 6, vr: (rnd(i + 7) - .5) * 14, c: [C.red, C.gold, C.cream, '#2fae6b', C.goldD][i % 5], w: 14 + rnd(i + 2) * 18, cookie: i % 9 === 0,
    }));
    const burst = (ctx, ct) => {
      for (const c of confetti) {
        const x = c.x + c.vx * ct * .55, y = 860 + c.vy * ct + 1100 * ct * ct;
        if (y > H + 60) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + c.vr * ct);
        if (c.cookie && imgs.cookie) ctx.drawImage(imgs.cookie, -32, -25, 64, 50);
        else { ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2); }
        ctx.restore();
      }
    };
    // name: one line if it fits big enough, otherwise two
    const nameLines = (ctx, name) => {
      let lines = [name], s = fitText(ctx, name, FONT, 960, 150);
      if (s < 104 && name.includes(' ')) {
        const wds = name.split(' '); let best = null;
        for (let i = 1; i < wds.length; i++) { const L = [wds.slice(0, i).join(' '), wds.slice(i).join(' ')]; const sz = Math.min(...L.map((x) => fitText(ctx, x, FONT, 960, 130))); if (!best || sz > best[1]) best = [L, sz]; }
        if (best[1] > s) { lines = best[0]; s = best[1]; }
      }
      return [lines, s];
    };
    const ribbon = (ctx, text, y, size, spacing, minW) => {
      ctx.font = `800 ${size}px ${BODY}`; ctx.letterSpacing = spacing + 'px';
      const rw = Math.max(minW, ctx.measureText(text).width + 140);
      ctx.fillStyle = C.red; pill(ctx, -rw / 2, y, rw, 110, 55); ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = C.cream; ctx.fillText(text, spacing / 2, y + 74 + (size === 64 ? 4 : 0)); ctx.letterSpacing = '0px';
    };

    function draw(ctx, t) {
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
        const label = multi ? `DAYS ${day0}\u2013${dayN} OF 12` : `DAY ${o.day} OF 12`;
        ctx.font = `800 56px ${BODY}`; const pw = multi ? Math.max(460, ctx.measureText(label).width + 120) : 460;
        ctx.fillStyle = C.red; pill(ctx, -pw / 2, 110, pw, 104, 52); ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.stroke();
        ctx.fillStyle = C.cream; ctx.fillText(label, 0, 182);
        ctx.restore();
        // count
        const cIn = seg(t, 1.3, 2.4);
        ctx.save(); ctx.globalAlpha = clamp(cIn * 3) * (1 - tOut); ctx.textAlign = 'center';
        ctx.fillStyle = C.cream; ctx.font = `800 150px ${FONT}`;
        ctx.fillText(Math.round(easeOut(cIn) * total).toLocaleString(), W / 2, 1120);
        ctx.fillStyle = C.soft; ctx.font = `600 50px ${BODY}`;
        const today = multi ? 'the draw' : 'today\u2019s draw';
        ctx.fillText(resc ? (!o.drawn ? 'rescues, one a day' : total === 1 ? `rescue in ${today}` : `rescues in ${today}`) : (total === 1 ? `person in ${today}` : `people in ${today}`), W / 2, 1195);
        ctx.restore();
      }
      // Bobby peeking from the bottom the whole time, hopping at each reveal
      if (imgs.bobby) {
        const pop = easeOutBack(seg(t, .3, 1.1));
        let jump = 0;
        for (const T of [...tl.map((x) => x.c0 + .2), ...(multi ? [SUM + .2] : [])]) if (t > T) jump = Math.max(jump, Math.abs(Math.sin((t - T) * 5)) * 40 * Math.max(0, 1 - (t - T) / 3));
        // tucked into the bottom-right corner (the photo is cut off on his right), looking up at the text
        const bw = 640, bh = bw * imgs.bobby.height / imgs.bobby.width;
        ctx.drawImage(imgs.bobby, W - bw + 14, H - bh * .64 * pop + 30 - jump, bw, bh);
      }

      picks.forEach((pk, k) => {
        const T = tl[k], strip = strips[k];
        // ---- 2. reel ----
        if (t > T.r0 && t < T.r1) {
          const a = seg(t, T.r0, T.r0 + .4) * (1 - seg(t, T.r1 - .4, T.r1));
          const p = seg(t, T.s0, T.s1), pos = (1 - Math.pow(1 - p, 2.2)) * (REEL - 3);
          const speed = 2.2 * Math.pow(1 - p, 1.2) * (REEL - 3) / 5.2;
          const cx = W / 2, cy = 860, rowH = 150, bw = 900, bh = 620;
          ctx.save(); ctx.globalAlpha = a;
          ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.font = `800 52px ${BODY}`; ctx.letterSpacing = '8px';
          const head = multi
            ? (p < 1 ? (resc && !o.drawn ? `DAY ${pk.day} RESCUE IS\u2026` : `DRAWING DAY ${pk.day}\u2026`) : `DAY ${pk.day} ${resc ? 'RESCUE' : 'WINNER'}`)
            : (p < 1 ? (resc && !o.drawn ? 'TODAY\u2019S RESCUE IS\u2026' : 'DRAWING\u2026') : (resc ? 'TODAY\u2019S RESCUE' : 'TODAY\u2019S WINNER'));
          ctx.fillText(head, cx, cy - bh / 2 - 60); ctx.letterSpacing = '0px';
          ctx.fillStyle = 'rgba(3,23,15,.72)'; pill(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 48); ctx.fill();
          ctx.strokeStyle = C.goldD; ctx.lineWidth = 6; ctx.stroke();
          ctx.save(); pill(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 48); ctx.clip();
          if (speed > .6) ctx.filter = `blur(${Math.min(9, speed * 1.4).toFixed(1)}px)`;
          const base = Math.floor(pos), frac = pos - base;
          for (let j = -3; j <= 3; j++) {
            const idx = base + j; if (idx < 0 || idx >= REEL) continue;
            const y = cy + (j - frac) * rowH, d = Math.abs(y - cy) / (bh / 2);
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

        // ---- 3. reveal ----
        if (t > T.f && t < T.c1 + .2) {
          const r = easeOutBack(seg(t, T.c0, T.c0 + .7)), out = multi ? seg(t, T.c1 - .3, T.c1 + .1) : 0;
          const ct = t - (T.f + .1);
          if (!multi || ct < 3.5) burst(ctx, ct);
          if (t > T.c0 && out < 1) {
            ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(W / 2, 820); ctx.scale(r, r); ctx.textAlign = 'center';
            // ribbon
            if (multi) ribbon(ctx, `DAY ${pk.day} ${resc ? 'RESCUE' : 'WINNER'}`, -330, 54, 9, 600);
            else {
              const rw = resc ? 820 : 600;
              ctx.fillStyle = C.red; pill(ctx, -rw / 2, -330, rw, 110, 55); ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.stroke();
              ctx.fillStyle = C.cream; ctx.font = `800 ${resc ? 54 : 64}px ${BODY}`; ctx.letterSpacing = resc ? '9px' : '12px'; ctx.fillText(resc ? 'TODAY\u2019S RESCUE' : 'WINNER', 6, resc ? -256 : -252); ctx.letterSpacing = '0px';
            }
            const [lines, s] = nameLines(ctx, pk.winner);
            ctx.font = `800 ${s}px ${FONT}`; const lh = s * 1.02, y0 = -(lines.length - 1) * lh / 2 - (lines.length - 1) * 20;
            ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowOffsetY = 10; ctx.fillStyle = C.gold; lines.forEach((ln, i) => ctx.fillText(ln, 0, y0 + i * lh)); ctx.shadowColor = 'transparent';
            const below = y0 + (lines.length - 1) * lh;
            if (multi) {
              ctx.fillStyle = resc ? C.gold : C.soft; ctx.font = resc ? `700 46px ${BODY}` : `600 44px ${BODY}`;
              const sub = resc ? (pk.handle || '') : `any piece + mystery item ${pad(pk.day)}/12`;
              if (sub) ctx.fillText(sub, 0, below + 110);
            } else if (resc) {
              ctx.fillStyle = C.cream; ctx.font = `700 54px ${BODY}`; ctx.fillText('gets today\u2019s Bobbymas donation', 0, below + 110);
              ctx.fillStyle = C.soft; ctx.font = `600 42px ${BODY}`; ctx.fillText('$50 + a share of 10% of merch sales', 0, below + 186);
              if (o.handle) { ctx.fillStyle = C.gold; ctx.font = `700 46px ${BODY}`; ctx.fillText(o.handle, 0, below + 258); }
            } else {
              ctx.fillStyle = C.cream; ctx.font = `700 56px ${BODY}`; ctx.fillText('Check your DMs \uD83C\uDF81', 0, 110);
              ctx.fillStyle = C.soft; ctx.font = `600 44px ${BODY}`;
              ctx.fillText(`Day ${o.day} of 12 \u00B7 any piece + mystery item ${pad(o.day)}/12`, 0, 190);
              if (o.rescue) { ctx.fillStyle = C.gold; ctx.font = `700 44px ${BODY}`; ctx.fillText(`Today\u2019s rescue: ${o.rescue}`, 0, 262); }
            }
            ctx.restore();
          }
          const flash = 1 - seg(t, T.f, T.f + .5);
          if (flash > 0) { ctx.fillStyle = `rgba(255,248,234,${flash * .85})`; ctx.fillRect(0, 0, W, H); }
        }
      });

      // ---- 4. summary of every pick (multi only) ----
      if (t > SUM) {
        const sIn = seg(t, SUM, SUM + .5), pop = easeOutBack(seg(t, SUM + .1, SUM + .8));
        ctx.save(); ctx.globalAlpha = sIn; ctx.textAlign = 'center'; ctx.translate(W / 2, 0);
        ctx.save(); ctx.translate(0, 300); ctx.scale(pop, pop); ribbon(ctx, resc ? 'RESCUES' : 'WINNERS', -55, 64, 12, 600); ctx.restore();
        picks.forEach((pk, k) => {
          const y = 450 + k * 250, rIn = easeOut(seg(t, SUM + .3 + k * .25, SUM + .9 + k * .25));
          ctx.save(); ctx.globalAlpha = sIn * rIn; ctx.translate(0, (1 - rIn) * 40);
          ctx.fillStyle = C.gold; ctx.font = `800 38px ${BODY}`; ctx.letterSpacing = '6px'; ctx.fillText(`DAY ${pk.day}`, 3, y); ctx.letterSpacing = '0px';
          const s = fitText(ctx, pk.winner, FONT, 940, 92); ctx.font = `800 ${s}px ${FONT}`;
          ctx.fillStyle = C.cream; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowOffsetY = 6; ctx.fillText(pk.winner, 0, y + 96); ctx.shadowColor = 'transparent';
          ctx.fillStyle = resc ? C.gold : C.soft; ctx.font = resc ? `700 38px ${BODY}` : `600 36px ${BODY}`;
          const sub = resc ? (pk.handle || '') : `any piece + mystery item ${pad(pk.day)}/12`;
          if (sub) ctx.fillText(sub, 0, y + 152);
          ctx.restore();
        });
        const lIn = seg(t, SUM + 1.1, SUM + 1.6);
        ctx.globalAlpha = sIn * lIn; ctx.fillStyle = C.cream; ctx.font = `700 48px ${BODY}`;
        ctx.fillText(resc ? 'Each gets $50 + a share of 10% of merch sales' : 'Check your DMs \uD83C\uDF81', 0, 1176);
        ctx.restore();
      }

      // footer
      const fIn = seg(t, FOOT, FOOT + .6);
      if (fIn > 0 && t > tl[0].f) {
        ctx.save(); ctx.globalAlpha = fIn; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(3,23,15,.8)'; pill(ctx, 90, 1250, W - 180, 150, 40); ctx.fill();
        ctx.fillStyle = C.cream; ctx.font = `700 50px ${BODY}`;
        const last = multi ? dayN : o.day;
        ctx.fillText(last >= 12 ? 'That\u2019s all 12. Thank you!' : multi ? `Next ${resc ? 'rescue' : 'draw'}: Day ${last + 1}` : (resc ? 'Next rescue tomorrow, 3pm ET' : 'Next draw tomorrow, 3pm ET'), W / 2, 1316);
        ctx.fillStyle = C.gold; ctx.font = `700 44px ${BODY}`;
        ctx.fillText(last < 12 ? 'Enter free at bobbytherabbit.com' : 'bobbytherabbit.com', W / 2, 1374);
        ctx.restore();
      }

      if (o.sample) {
        ctx.save(); ctx.fillStyle = 'rgba(196,31,55,.92)'; pill(ctx, 40, 40, 330, 76, 38); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 40px ${BODY}`; ctx.textAlign = 'center'; ctx.fillText('SAMPLE', 205, 92); ctx.restore();
      }
    }
    draw.dur = multi ? SUM + 6.4 : DUR;
    draw.poster = multi ? SUM + 2.4 : 9.9;
    draw.multi = multi; draw.days = [day0, dayN];
    return draw;
  }

  function pickType() {
    const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return types.find((x) => window.MediaRecorder && MediaRecorder.isTypeSupported(x)) || '';
  }

  async function open(o) {
    await Promise.all([document.fonts.load(`800 100px "Bricolage Grotesque"`), document.fonts.load(`700 40px "Inter Tight"`), document.fonts.load(`800 40px "Inter Tight"`)]).catch(() => {});
    const [bobby, cookie] = await Promise.all([img('/assets/bobby/bobby-lookup.webp'), img('/assets/cookie.png')]);
    const draw = makeScene(o, { bobby, cookie }), D = draw.dur, multi = draw.multi, [d0, dN] = draw.days, pad = (d) => String(d).padStart(2, '0');

    const wrap = document.createElement('div');
    wrap.className = 'reel-modal';
    wrap.innerHTML = `<div class="reel-box">
      <canvas width="${W}" height="${H}"></canvas>
      <div class="reel-side">
        <h3>${o.sample ? 'Preview (sample names)' : `${multi ? `Days ${d0}\u2013${dN}` : `Day ${o.day}`} ${o.mode === 'rescue' ? 'rescue' : 'reveal'} video`}</h3>
        <p class="small muted">${o.sample ? 'Made-up names, nobody is drawn. Draw for real at 3pm and this button makes the real one.' : (o.mode === 'rescue' ? (multi ? 'Reveals the rescue saved for each day. The reel scrolls through the other rescues.' : 'Reveals the rescue saved for this day. The reel scrolls through the other rescues in the draw.') : (multi ? 'Uses the winners HQ already drew for each day, one after another. Other names in the reel are partly hidden.' : 'Uses the winner HQ already drew. Other names in the reel are partly hidden.'))}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn" data-k="play">Play</button>
          <button class="btn pri" data-k="rec">Record &amp; download</button>
          <button class="btn" data-k="close">Close</button>
        </div>
        <p class="small muted" data-k="msg" style="margin-top:10px">1080 \u00D7 1920, about ${Math.round(D)} seconds, no sound so you can add music in Instagram.</p>
      </div></div>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d'), msg = wrap.querySelector('[data-k=msg]');
    let raf = 0, start = 0, rec = null;
    const frame = (now) => { const t = (now - start) / 1000; draw(ctx, Math.min(t, D)); if (t < D) raf = requestAnimationFrame(frame); else stop(); };
    const play = () => { cancelAnimationFrame(raf); start = performance.now(); raf = requestAnimationFrame(frame); };
    const stop = () => { if (rec && rec.state === 'recording') rec.stop(); };
    draw(ctx, draw.poster);
    wrap.querySelector('[data-k=play]').onclick = play;
    wrap.querySelector('[data-k=close]').onclick = () => { cancelAnimationFrame(raf); stop(); wrap.remove(); };
    wrap.querySelector('[data-k=rec]').onclick = () => {
      const type = pickType(); if (!type) { msg.textContent = 'This browser can\u2019t record video. Try Chrome or Safari, or screen-record the preview.'; return; }
      const chunks = []; rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 12e6 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm', blob = new Blob(chunks, { type: type.split(';')[0] });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = `bobbymas-${multi ? `days${pad(d0)}-${pad(dN)}` : `day${pad(o.day)}`}-${o.mode === 'rescue' ? 'rescue' : 'winner'}${multi ? 's' : ''}${o.sample ? '-sample' : ''}.${ext}`; a.click();
        msg.textContent = ext === 'mp4' ? 'Saved an MP4. Ready for Instagram.' : 'Saved a WebM (this browser can\u2019t make MP4). Instagram needs MP4: open it in Chrome or Safari and record again, or convert it.';
      };
      rec.start(); msg.textContent = 'Recording\u2026 keep this tab open until it finishes.'; play();
    };
  }
  window.BobbyReel = { open, _make: makeScene };
})();
