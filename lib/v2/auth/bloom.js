// bloom.js: the right panel's background. Rings of "/" marks spread outward from the chat window, keeping its rounded-rectangle shape (distance to the window's edge), one ring every 2.4 seconds;
// each ring grows for 8 seconds and fades, with a firm leading edge and a soft trail. A ring takes the colour of the tab that is on when it starts (blue, orange or magenta) and goes paler as it travels out.
// Adapted from the homepage's Ask window rings (v2-flowers.js): same 22 degree lean. Still (a few frozen rings) with reduced motion.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const S = 8, HALF = 3.2, LEAN = Math.tan(22 * Math.PI / 180), BEAT = 2.4, LIFE = 8, AHEAD = 7, TRAIL = 46;
const TABS = { '#2F6BE5': [47, 107, 229], '#E5642A': [229, 100, 42], '#C0399B': [192, 57, 155] };   // the ring takes the colour of the tab that is on when it starts
const tabColour = cv => { const on = cv.parentNode.querySelector('.job.on'); return TABS[on && on.style.getPropertyValue('--c').trim()] || TABS['#2F6BE5']; };
const col = (c, k) => c.map(v => Math.round(v + (200 - v) * Math.min(1, k) * .45)).join(',');   // paler as it travels out
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function startBloom(cv) {
  if (!cv) return;
  const g = cv.getContext('2d'), born = {}; let W = 0, H = 0, dpr = 1, last = 0, cx = 0, cy = 0, RMAX = 0;
  let hw = 280, hh = 200, RAD = 28;   // the window's half size and corner radius: the rings follow its rounded shape
  function geo() {
    const r = cv.getBoundingClientRect(), w = cv.parentNode.querySelector('.ac-ring'), q = w && w.getBoundingClientRect();
    if (q) { cx = q.left - r.left + q.width / 2; cy = q.top - r.top + q.height / 2; hw = q.width / 2; hh = q.height / 2; }
  }
  function size() {
    const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; geo();
    RMAX = Math.max(W - cx, cx, H - cy, cy) - Math.min(hw, hh) + 60; if (reduced) paint(0);
  }
  function paint(now) {
    geo(); const t = reduced ? 9 : now / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1.5; g.lineCap = 'round';
    const rings = [];
    for (let n = Math.floor((t - LIFE) / BEAT); n <= Math.floor(t / BEAT); n++) { const age = t - n * BEAT; if (age < 0 || age >= LIFE) continue; const x01 = age / LIFE;
      born[n] = born[n] || tabColour(cv); rings.push({ c: born[n], front: RMAX * (1 - Math.pow(1 - x01, 1.8)) - 4, env: ss(0, .12, x01) * (1 - ss(.35, 1, x01)), k: x01 }); }
    if (!rings.length) return;
    for (let y = S / 2; y < H; y += S) for (let x = S / 2; x < W; x += S) {
      const qx = Math.abs(x - cx) - hw + RAD, qy = Math.abs(y - cy) - hh + RAD, r = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RAD; let best = 0, bk = 0;
      let bc = null;
      for (const o of rings) { const d = r - o.front, a = d > 0 ? (d < AHEAD ? 1 - d / AHEAD : 0) : (-d < TRAIL ? Math.pow(1 - -d / TRAIL, 1.7) * .8 : 0), v = o.env * a; if (v > best) { best = v; bk = o.k; bc = o.c; } }
      if (best < .04) continue;
      g.strokeStyle = 'rgba(' + col(bc, bk) + ',' + Math.min(.7, best * .8).toFixed(3) + ')';
      g.beginPath(); g.moveTo(x - LEAN * HALF, y + HALF); g.lineTo(x + LEAN * HALF, y - HALF); g.stroke();
    }
  }
  function frame(now) { if (!cv.isConnected) return; if (now - last > 33) { last = now; paint(now); } requestAnimationFrame(frame); }
  size(); new ResizeObserver(size).observe(cv); new ResizeObserver(size).observe(cv.parentNode);
  if (!reduced) requestAnimationFrame(frame);
}
