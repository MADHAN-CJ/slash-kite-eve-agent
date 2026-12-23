// chips.js: copied from the tour flow. Soft market chips (made-up symbols and prices) drift up like bubbles, each with a halo of "/" marks. Sign-up uses it for the right panel once you are in.
//   setPicked(list)  only the markets picked on screen 1 show (nothing picked: all of them)
//   focus(list|null) overrides the picks for a screen (the watch screen shows commodities)
//   burst(x, y, m, n) n chips pop out from a point
//   every chip also wears a halo of "/" marks that twinkles.
//   ping(x, y, o)    a ring of "/" marks runs out from a point; with o.light, chips it crosses light up as it passes
// The tint is the page's --sky: blue, then orange on the watch screen. Reduced motion: a still scatter, no bursts or pings.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const POOL = {
  eq: ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'ITC', 'SBIN', 'ICICIBANK', 'LT', 'AXISBANK', 'MARUTI', 'BHARTIARTL', 'WIPRO'],
  ix: ['NIFTY 50', 'BANKNIFTY', 'SENSEX', 'FINNIFTY', 'NIFTY IT', 'MIDCPNIFTY', 'NIFTY AUTO', 'NIFTY PHARMA'],
  fo: ['NIFTY 25800 CE', 'BANKNIFTY 54000 PE', 'RELIANCE FUT', 'NIFTY FUT', 'HDFCBANK 1900 CE', 'TCS 4100 PE', 'BANKNIFTY FUT', 'SBIN 820 CE'],
  mcx: ['CRUDEOIL', 'GOLD', 'SILVER', 'NATURALGAS', 'COPPER', 'GOLDM', 'ZINC', 'CRUDEOILM'],
};
const ALL = Object.keys(POOL), TARGET = 28;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const out = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const base = m => m === 'ix' ? rnd(21000, 56000) : m === 'mcx' ? rnd(900, 7200) : m === 'fo' ? rnd(40, 420) : rnd(250, 3900);
const fmt = (m, v) => m === 'eq' ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('en-IN');
const money = m => fmt(m, base(m));
const S = 10, HALF = 3.2, LEAN = Math.tan(22 * Math.PI / 180), AHEAD = 7, TRAIL = 46;   // slash marks, as in the rings of the earlier rounds

export function startChips(root, opt) {
  if (!root) return { burst() {}, ping() {}, setPicked() {}, focus() {}, spotlight() {}, spotSet() {}, spotShake() {}, spotOff() {}, live() {} };
  let dimmed = false, dimF = .3, spot = null, liveT = 0, picked = [], over = null, W = 0, H = 0, rings = [], raf = 0, dpr = 1;
  const cv = document.createElement('canvas'); cv.className = 'sl'; root.appendChild(cv); const g = cv.getContext('2d');
  const active = () => over || (picked.length ? picked : ALL);
  const sky = () => { const h = getComputedStyle(root).getPropertyValue('--sky').trim(), n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  let seeded = false;
  function size() { const r = root.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; if (!seeded && W > 300) { seeded = true; seed(); } }
  const nameOf = el => el.firstChild.textContent, mktOf = n => ALL.find(k => POOL[k].includes(n));
  function chip(m, name) {
    const up = Math.random() > .35, el = document.createElement('div'), v = base(m), pc = rnd(.1, 2.4) * (up ? 1 : -1);
    el.className = 'chip' + (up ? '' : ' dn'); el.dataset.k = m; el._m = m; el._v = v; el._b = v; el._pc = pc;
    el.innerHTML = '<b>' + (name || pick(POOL[m])) + '</b><span>' + fmt(m, v) + '</span><i>' + (up ? '▲' : '▼') + ' ' + Math.abs(pc).toFixed(2) + '%</i><div class="more"></div>';
    return el;
  }
  function drift(progress, fadeIn, name, xx) {
    const m = name ? mktOf(name) : pick(active()), el = chip(m, name), s = rnd(.6, .95), x = xx == null ? rnd(W * .03, W - 130) : xx, dur = rnd(20000, 34000) / s, sway = rnd(-40, 40);
    const o = (.5 + .45 * (s - .6) / .35).toFixed(2); el.dataset.o = o; const o2 = dimmed ? (o * dimF).toFixed(2) : o; el.style.filter = s < .75 ? 'blur(.5px)' : 'none';
    el.style.opacity = fadeIn ? '0' : o2; el.style.setProperty('--s', s); if (fadeIn) el.classList.add('gone'); root.appendChild(el);
    if (fadeIn) requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = o2; el.classList.remove('gone'); }));
    const a = el.animate([{ translate: `${x}px ${H + 30}px` }, { translate: `${x + sway}px -70px` }], { duration: dur, easing: 'linear', fill: 'both' });
    a.currentTime = (progress == null ? 0 : progress) * dur; a.onfinish = () => el.remove();
    if (spot && nameOf(el) === spot.name) { if (fadeIn) setTimeout(() => applySpot(el), 60); else applySpot(el); }
    return el;
  }
  const all = () => [...root.querySelectorAll('.chip[data-o]')];
  const chips = () => all().filter(el => !el.classList.contains('gone'));
  const isSpot = el => el.classList.contains('spot');
  const op = el => dimmed && !isSpot(el) ? (el.dataset.o * dimF).toFixed(2) : el.dataset.o;
  function refilter() {   // chips of a market that is off shrink where they float; turn it back on and they grow back. No chip is added or moved.
    const on = active();
    all().forEach(el => { if (isSpot(el)) return; const off = !on.includes(el.dataset.k); el.classList.toggle('gone', off); el.style.opacity = off ? '0' : op(el); });
  }
  function dim(on, f) { dimmed = on; if (f) dimF = f; all().forEach(el => { if (!isSpot(el) && !el.classList.contains('gone')) el.style.opacity = op(el); }); }
  const setPx = (el, v) => { el._v = v; el.querySelector('span').textContent = fmt(el._m, v); };
  // spotlight: every chip with this name opens up where it floats (bigger, full strength, one more row); the rest step back.
  function applySpot(el) {
    if (isSpot(el)) return; const w0 = el.offsetWidth; el._w0 = w0; el.style.width = w0 + 'px';
    el.classList.remove('gone'); el.classList.add('spot'); el.style.opacity = '1'; paintSpot(el);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = Math.max(w0, spot && spot.w || 0) + 'px'; }));
  }
  function paintSpot(el) { if (!spot) return; el.querySelector('.more').innerHTML = spot.html; if (spot.price != null) setPx(el, spot.price); el.classList.toggle('x', !!spot.x); }
  function spotlight(name, o) {
    o = o || {}; spot = { name, html: o.html || '', price: o.price, w: o.w || 236, x: false }; dim(true, o.factor || .3);
    all().forEach(el => { if (nameOf(el) === name) applySpot(el); });
    // one more of them, entering below the window, so there is always one in view
    const r = root.getBoundingClientRect(), av = o.avoid, y = av ? Math.min(H - 150, av.bottom - r.top + 70) : H * .8;
    drift((H + 30 - y) / (H + 100), true, name, Math.max(W * .04, Math.min(W - 250, rnd(W * .05, W - 250))));
  }
  function spotSet(html, price, x) { if (!spot) return; spot.html = html; spot.price = price; spot.x = !!x; all().forEach(el => { if (isSpot(el)) paintSpot(el); }); }
  function spotShake(quiet) {   // a ring of / marks from every spot chip, and (unless quiet) a shake
    all().forEach(el => { if (!isSpot(el)) return; if (!quiet) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 900); }
      const b = el.getBoundingClientRect(); ping(b.left + b.width / 2, b.top + b.height / 2, { max: 320, life: 1.8, a: .9 }); });
  }
  function spotOff() {
    spot = null; all().forEach(el => { if (!isSpot(el)) return; el.classList.remove('spot', 'x', 'shake'); el.style.width = el._w0 + 'px'; setTimeout(() => { el.style.width = ''; el.querySelector('.more').innerHTML = ''; }, 650); });
    dim(false); refilter();
  }
  // live prices: the chips that are not in the spotlight tick up and down like a real tape
  function live(on) {
    clearInterval(liveT); if (!on || reduced) return;
    liveT = setInterval(() => chips().forEach(el => {
      if (isSpot(el) || Math.random() > .4) return; const v = el._v * (1 + rnd(-.0016, .0016)); setPx(el, v);
      const pc = el._pc + (v / el._b - 1) * 100, i = el.querySelector('i'); i.textContent = (pc >= 0 ? '▲ ' : '▼ ') + Math.abs(pc).toFixed(2) + '%'; el.classList.toggle('dn', pc < 0);
    }), 800);
  }
  function burst(px, py, m, n) {
    if (reduced) return;
    const r = root.getBoundingClientRect(), x = px - r.left, y = py - r.top;
    for (let i = 0; i < n; i++) {
      const el = chip(m || pick(active())), ang = rnd(-Math.PI * .6, .1), d = rnd(120, 300), s = rnd(.9, 1.2);
      root.appendChild(el); const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d;
      const a = el.animate([
        { transform: `translate(${x - 60}px,${y - 14}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${x - 60 + dx}px,${y - 14 + dy}px) scale(${s})`, opacity: .95, offset: .35 },
        { transform: `translate(${x - 60 + dx * 1.15}px,${y - 14 + dy - 90}px) scale(${s})`, opacity: 0 }], { duration: rnd(2600, 3600), delay: i * 70, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' });
      a.onfinish = () => el.remove();
    }
  }
  function ping(px, py, o) {
    if (reduced) return; o = o || {};
    const r = root.getBoundingClientRect(), x = px - r.left, y = py - r.top, max = o.max || 520, life = o.life || 2.2, t0 = performance.now() / 1000;
    rings.push({ x, y, max, life, t0, c: sky(), a: o.a == null ? 1 : o.a });
    if (o.light) (o.light === 'spot' ? all().filter(isSpot) : chips()).forEach(el => {   // light each chip at the moment the ring reaches it
      const b = el.getBoundingClientRect(), d = Math.hypot(b.left - r.left + b.width / 2 - x, b.top - r.top + b.height / 2 - y);
      if (d > max) return; const delay = life * (1 - Math.pow(1 - d / max, 1 / 3)) * 1000;
      setTimeout(() => { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 900); }, delay);
    });
  }
  const R = 26, slash = (x, y, col, al) => { g.strokeStyle = 'rgba(' + col + ',' + al.toFixed(3) + ')'; g.beginPath(); g.moveTo(x - LEAN * HALF, y + HALF); g.lineTo(x + LEAN * HALF, y - HALF); g.stroke(); };
  function draw(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1.5; g.lineCap = 'round';
    const r = root.getBoundingClientRect(), base = sky(), pale = base.map(v => Math.round(v + (200 - v) * .35)).join(',');
    // a halo of "/" marks around every chip: it moves with the chip and twinkles
    for (const el of chips()) {
      const o = parseFloat(el.style.opacity) || 0; if (o < .05) continue;
      const b = el.getBoundingClientRect(), x0 = b.left - r.left, y0 = b.top - r.top, x1 = b.right - r.left, y1 = b.bottom - r.top;
      if (x1 < -R || y1 < -R || x0 > W + R || y0 > H + R) continue;
      for (let y = Math.floor((y0 - R) / S) * S + S / 2; y < y1 + R; y += S) for (let x = Math.floor((x0 - R) / S) * S + S / 2; x < x1 + R; x += S) {
        const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); if (d < 3 || d >= R) continue;
        const a = Math.pow(1 - d / R, 1.6) * .45 * o * (.65 + .35 * Math.sin(t * 2 + x * .05 + y * .07)); if (a > .03) slash(x, y, pale, a);
      }
    }
    // check pings: rings of "/" marks
    rings = rings.filter(q => t - q.t0 < q.life); if (!rings.length) return;
    const rs = rings.map(q => { const age = (t - q.t0) / q.life; return { q, front: q.max * out(age), env: ss(0, .12, age) * (1 - ss(.35, 1, age)) * q.a, age }; });
    for (let y = S / 2; y < H; y += S) for (let x = S / 2; x < W; x += S) {
      let best = 0, bk = 0, bc = null;
      for (const z of rs) {
        const d = Math.hypot(x - z.q.x, y - z.q.y) - z.front, a = d > 0 ? (d < AHEAD ? 1 - d / AHEAD : 0) : (-d < TRAIL ? Math.pow(1 - -d / TRAIL, 1.7) * .8 : 0), v = a * z.env;
        if (v > best) { best = v; bk = z.age; bc = z.q.c; }
      }
      if (best < .04) continue;
      slash(x, y, bc.map(v => Math.round(v + (200 - v) * Math.min(1, bk) * .45)).join(','), Math.min(.7, best * .8));
    }
  }
  let last = 0;
  function frame(ts) { if (!root.isConnected) return; if (ts - last > 33) { last = ts; draw(performance.now() / 1000); } raf = requestAnimationFrame(frame); }
  function rise(el, p) {   // a chip floats up from the bottom, quick at first and slowing into its normal drift, so it never stops
    const a = el.getAnimations()[0]; if (!a) return; const to = p * a.effect.getTiming().duration, D = 3000 + p * 5000, B = Math.max(0, 3 * (to / D - 1)), t0 = performance.now() + 250; a.currentTime = 0;
    const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / D)); a.updatePlaybackRate(1 + B * (1 - k) * (1 - k)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function seed() {
    if (reduced) { for (let i = 0; i < 14; i++) { const el = chip(pick(ALL)); el.style.cssText = `left:${rnd(44, 88)}%;top:${rnd(5, 90)}%;opacity:.5`; el.dataset.o = '.5'; root.appendChild(el); } }
    else { for (let i = 0; i < TARGET; i++) { const p = (i + Math.random() * .8) / TARGET; if (opt && opt.rise) rise(drift(0, false), p); else drift(p); } setInterval(() => { if (root.isConnected && !document.hidden && all().length < TARGET + 4) drift(0); }, 700); }
  }
  size(); new ResizeObserver(size).observe(root);
  if (reduced) setTimeout(() => draw(0), 80); else raf = requestAnimationFrame(frame);
  return { burst, ping, setPicked(l) { picked = l.slice(); refilter(); }, focus(l) { over = l; refilter(); }, spotlight, spotSet, spotShake, spotOff, live };
}
