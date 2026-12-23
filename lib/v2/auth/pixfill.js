// pixfill.js: the right panel's quiet tint. When the example changes (Ask, Alert, Build) the new colour grows out from the centre of the window, with an edge of square pixels:
// big blocks at the very front, then medium, then small, then solid. When it has grown over the whole panel it becomes the panel's flat background. Reduced motion: just the flat colour.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const TINT = .04, SIZES = [48, 24, 12, 6], BAND = 34, MS = 1500;   // 4% of the tab's colour on white; four layers of blocks, each 34px deep; 1.5s to cover the panel
const tint = hex => '#' + [1, 3, 5].map(i => Math.round(255 + (parseInt(hex.substr(i, 2), 16) - 255) * TINT).toString(16).padStart(2, '0')).join('');
const ease = t => 1 - Math.pow(1 - t, 2.4);

export function startPixFill(cv) {
  if (!cv) return;
  const g = cv.getContext('2d'), host = cv.parentNode, jobs = host.querySelector('.jobs'); let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, run = 0, now = '';
  function size() { const r = cv.getBoundingClientRect(), w = host.querySelector('.ac-ring'), q = w && w.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cx = q ? q.left - r.left + q.width / 2 : W / 2; cy = q ? q.top - r.top + q.height / 2 : H / 2; }
  function paint(r, colour) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = colour;
    const core = r - SIZES.length * BAND;
    if (core > 0) { g.beginPath(); g.arc(cx, cy, core, 0, 6.2832); g.fill(); }
    SIZES.forEach((s, i) => {   // layer 0 (the biggest blocks) is the outermost ring
      const hi = r - i * BAND, lo = r - (i + 1) * BAND; if (hi <= 0) return;
      for (let y = Math.floor((cy - hi) / s) * s; y < cy + hi; y += s) for (let x = Math.floor((cx - hi) / s) * s; x < cx + hi; x += s) {
        const d = Math.hypot(x + s / 2 - cx, y + s / 2 - cy); if (d >= lo && d < hi) g.fillRect(x, y, s, s);
      }
    });
  }
  function go(hex) {
    const c = tint(hex), id = ++run; if (c === now) return; const from = now; now = c;
    if (reduced || !W) { host.style.background = c; return; }
    const rmax = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + SIZES.length * BAND, t0 = performance.now();
    if (from) host.style.background = from;
    const step = t => { if (id !== run || !cv.isConnected) return; const k = Math.min(1, (t - t0) / MS); paint(rmax * ease(k), c);
      if (k < 1) requestAnimationFrame(step); else { host.style.background = c; g.clearRect(0, 0, W, H); } };
    requestAnimationFrame(step);
  }
  const read = () => { if (host.classList.contains('is-chips')) return; const on = jobs.querySelector('.job.on'), c = on && on.style.getPropertyValue('--c').trim(); if (/^#[0-9a-f]{6}$/i.test(c)) go(c); };
  size(); new ResizeObserver(() => { size(); }).observe(host); read();
  new MutationObserver(read).observe(jobs, { attributes: true, subtree: true, attributeFilter: ['class'] });
}
