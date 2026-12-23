// kitebloom.js: the right panel's background. Rings of "/" marks spread outward from the shape of the Kite logo (not a circle or a box): one ring every 2.4 seconds, each growing for 8 seconds
// and fading, with a firm leading edge and a soft trail. Same marks as sign-up's bloom.js (22 degree lean). Still (a few frozen rings) with reduced motion.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const S = 8, HALF = 3.2, LEAN = Math.tan(22 * Math.PI / 180), BEAT = 2.4, LIFE = 8, AHEAD = 7, TRAIL = 46, BLUE = [47, 107, 229];
const KITE = [[30, 0], [0, 30], [30, 60], [90, 60], [60, 30], [90, 0]];   // the outline of Kite's official mark, 90 x 60 (kite-logo.svg)
const GREEN = [32, 140, 84];   // when Kite is connected the rings turn green (data-tone="ok")
const col = (k, base) => base.map(v => Math.round(v + (200 - v) * Math.min(1, k) * .45)).join(',');
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function startKiteBloom(cv) {
  if (!cv) return;
  const g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, sc = 1, RMAX = 0, last = 0, P = KITE;
  function size() {
    const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
    cx = W / 2; cy = H / 2; sc = Math.min(W * 1.1, 800) / 90;   // the logo shape, a little wider than the panel, centred (the browser card covers its middle)
    P = KITE.map(([x, y]) => [cx + (x - 45) * sc, cy + (y - 30) * sc]);
    RMAX = Math.hypot(W, H) / 2 + 60; if (reduced) paint(0);
  }
  function sd(x, y) {   // signed distance to the logo shape (negative inside)
    let d = 1e9, inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
      if ((ay > y) !== (by > y) && x < ax + (y - ay) / (by - ay) * dx) inside = !inside;
    }
    return inside ? -d : d;
  }
  function paint(now) {
    const t = reduced ? 9 : now / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1.5; g.lineCap = 'round';
    const rings = [];
    for (let n = Math.floor((t - LIFE) / BEAT); n <= Math.floor(t / BEAT); n++) { const age = t - n * BEAT; if (age < 0 || age >= LIFE) continue; const x01 = age / LIFE;
      rings.push({ front: RMAX * (1 - Math.pow(1 - x01, 1.8)) - 4, env: ss(0, .12, x01) * (1 - ss(.35, 1, x01)), k: x01 }); }
    if (!rings.length) return;
    for (let y = S / 2; y < H; y += S) for (let x = S / 2; x < W; x += S) {
      const r = sd(x, y); let best = 0, bk = 0;
      for (const o of rings) { const d = r - o.front, a = d > 0 ? (d < AHEAD ? 1 - d / AHEAD : 0) : (-d < TRAIL ? Math.pow(1 - -d / TRAIL, 1.7) * .8 : 0), v = o.env * a; if (v > best) { best = v; bk = o.k; } }
      if (best < .04) continue;
      g.strokeStyle = 'rgba(' + col(bk, cv.dataset.tone === 'ok' ? GREEN : BLUE) + ',' + Math.min(.7, best * .8).toFixed(3) + ')';
      g.beginPath(); g.moveTo(x - LEAN * HALF, y + HALF); g.lineTo(x + LEAN * HALF, y - HALF); g.stroke();
    }
  }
  function frame(now) { if (!cv.isConnected) return; if (now - last > 33) { last = now; paint(now); } requestAnimationFrame(frame); }
  size(); const ro = new ResizeObserver(size); ro.observe(cv);
  if (!reduced) requestAnimationFrame(frame);
  return () => ro.disconnect();   // the frame loop stops by itself once the canvas leaves the page
}
