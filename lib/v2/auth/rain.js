// rain.js: the inbox card's background on the code step. Small "/" marks drift down along their own lean (22 degrees), like light rain,
// in Ask blue, Alert orange and Build magenta; each fades in, falls and fades out. Same mark and lean as the right panel's rings. Still with reduced motion.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const LEAN = Math.tan(22 * Math.PI / 180), COLS = ['47,107,229', '229,100,42', '192,57,155'];
export function startRain(cv) {
  if (!cv) return;
  const g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, last = 0, P = [];
  const mk = (fresh) => ({ x: Math.random() * (W + 60) - 30, y: fresh ? Math.random() * H : -10 - Math.random() * 30, v: 10 + Math.random() * 16, h: 3 + Math.random() * 2.2, c: COLS[Math.floor(Math.random() * 3)], a: .5 + Math.random() * .45 });
  function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; P = Array.from({ length: Math.round(W * H / 520) }, () => mk(true)); if (reduced) draw(0); }
  function draw(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1.5; g.lineCap = 'round';
    for (const p of P) {
      p.y += p.v * dt; p.x -= p.v * dt * LEAN;   // along the slash: down and to the left
      if (p.y > H + 10 || p.x < -20) Object.assign(p, mk(false));
      const edge = Math.min(1, p.y / 24, (H - p.y) / 24), a = p.a * Math.max(0, edge);
      if (a <= .02) continue;
      g.strokeStyle = 'rgba(' + p.c + ',' + a.toFixed(3) + ')'; g.beginPath(); g.moveTo(p.x - LEAN * p.h, p.y + p.h); g.lineTo(p.x + LEAN * p.h, p.y - p.h); g.stroke();
    }
  }
  function frame(now) { if (!cv.isConnected) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; draw(dt); requestAnimationFrame(frame); }
  size(); new ResizeObserver(size).observe(cv);
  if (!reduced) requestAnimationFrame(frame);
}
