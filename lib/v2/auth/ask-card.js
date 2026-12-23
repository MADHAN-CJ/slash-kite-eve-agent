// ask-card.js: the example on the right of the sign-up page. It plays one question the way the homepage "How to ask a market question"
// window does: the question lands as a bubble, two steps shimmer then settle into "Read ... for 2s", a candle chart draws, and the answer
// fades in word by word. Adapted from the homepage's v2-ask.js (a flow never imports another flow's files). All numbers are made up.
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
  // ---- charts. Every chart has labelled axes and says what the colours mean; the one-line answer repeats the number the chart shows.
var CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
var ASK = '#2F6BE5', ASKT = '#D4E0F9', UP = '#2E9E6B', DN = '#D9594C', AX = '#9a9a9a', GRID = '#EDEDED';
function tx(x, y, t, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" text-anchor="' + (o.a || 'start') + '" fill="' + (o.c || AX) + '" font-size="' + (o.s || 10.5) + '">' + t + '</text>'; }
function pill(x, y, t, w) { return '<g class="fd" style="animation-delay:.9s"><rect x="' + (x - w / 2) + '" y="' + y + '" width="' + w + '" height="20" rx="10" fill="#1a1a1a"/>' + tx(x, y + 14, t, { a: 'middle', c: '#fff', s: 11 }) + '</g>'; }
function candles(f) {   f = f || 1;   // 26 five-minute candles from 9:15; the opening range is the first 6 (30 minutes), the first close above it is the 10:00 break
var k, p, o, c, C = [[46,49,45,51],[49,44,41.5,50],[44,48,43,49],[48,46,45,52.5],[46,50,45,53],[50,49,48,51.5],[49,52,48.5,53],[52,51,50,53],[51,53,50,53.5],[53,57,52.5,58]];   // [open, close, low, high]; each opens where the last closed
  for (k = 10; k < 26; k++) { p = C[k - 1][1]; o = p; c = Math.max(46, Math.min(65, p + .4 + 3.4 * Math.sin(k * 2.3))); C.push([o, c, Math.max(41, Math.min(o, c) - 1.2 - Math.abs(Math.cos(k * 1.3)) * 2.4), Math.min(67, Math.max(o, c) + 1.2 + Math.abs(Math.sin(k * 1.7)) * 2.4)]); }
  function y(v) { return f * (128 - (v - 38) * 4.2); }
  function X(i) { return 22 + i * 17; }
var s = '<svg viewBox="0 0 480 ' + (160 * f) + '" aria-hidden="true">';
  [45, 49, 57, 61, 65].forEach(function (v) { s += '<line x1="8" x2="472" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(10,10,10,.07)" stroke-dasharray="2 4"/>'; });
  for (k = 0; k < 26; k += 4) s += '<line x1="' + X(k) + '" x2="' + X(k) + '" y1="' + y(67) + '" y2="' + y(40) + '" stroke="rgba(10,10,10,.06)" stroke-dasharray="2 4"/>';
  s += '<rect x="8" y="' + y(53) + '" width="464" height="' + (y(41) - y(53)) + '" rx="3" fill="rgba(10,10,10,.04)"/><line x1="8" x2="472" y1="' + y(53) + '" y2="' + y(53) + '" stroke="#bdbdbd" stroke-dasharray="3 4"/><line x1="8" x2="472" y1="' + y(41) + '" y2="' + y(41) + '" stroke="#bdbdbd" stroke-dasharray="3 4"/>';
  s += tx(468, y(53) - 5, 'Range high 24,612', { a: 'end' }) + tx(468, y(41) + 13, 'Range low 24,548', { a: 'end' });
  C.forEach(function (c, i) {
  var x = X(i), up = c[1] >= c[0], col = up ? UP : DN, top = y(Math.max(c[0], c[1])), bot = y(Math.min(c[0], c[1]));
    s += '<g class="cd" style="animation-delay:' + (i * 30) + 'ms"><line x1="' + x + '" x2="' + x + '" y1="' + y(c[3]) + '" y2="' + y(c[2]) + '" stroke="' + col + '" stroke-width="1.3" stroke-linecap="round"/><rect x="' + (x - 5) + '" y="' + top + '" width="10" height="' + Math.max(bot - top, 2) + '" rx="1" fill="' + col + '"/></g>';
  });
  function avg(n, col, w) {   // a smooth n-candle average of the close
  var P = C.map(function (c, i) { var m = 0, t = 0, j; for (j = Math.max(0, i - n + 1); j <= i; j++) { t += C[j][1]; m++; } return [X(i), y(t / m)]; }), d = 'M' + P[0], q;
    for (q = 1; q < P.length - 1; q++) d += ' Q' + P[q] + ' ' + (P[q][0] + P[q + 1][0]) / 2 + ',' + (P[q][1] + P[q + 1][1]) / 2;
    return '<path class="fd" d="' + d + ' L' + P[P.length - 1] + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }
  s += avg(9, '#E5642A', 1.4) + avg(4, '#2F6BE5', 1.6);
  ['9:15', '9:55', '10:35', '11:15'].forEach(function (t, k) { s += tx(X(k * 8), 154 * f, t, { a: 'middle' }); });
  return s + pill(X(9), 4, 'Breaks 10:00', 86) + '</svg>';
}
function head(s) { return '<div class="wch"><b>' + s.l + '</b><span>' + s.r + '</span></div>' + (s.leg ? '<div class="wleg"><span><i style="background:' + ASK + '"></i>Closed by noon</span><span><i style="background:' + ASKT + '"></i>Did not close</span></div>' : ''); }
function chartCard(s, f) { return '<div class="wchart">' + head(s) + s.chart(f) + '</div>'; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function words(t) { return t.split(' ').map(function (w, i) { return '<span class="w" style="animation-delay:' + (i * 30) + 'ms">' + esc(w) + '</span>'; }).join(' '); }
var PX = '<span class="px"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
function stepDone(st) { return '<span class="wi">' + CHECK + '</span><span class="wl">' + esc(st[1]) + '</span><span class="wsub">' + esc(st[2]) + '</span><span class="wdur">for ' + st[3] + '</span>'; }
function stepRun(st) { return '<span class="wi">' + PX + '</span><span class="wl shim">' + esc(st[0]) + '</span>'; }
var RADAR = '<span class="radar" aria-hidden="true"><i></i></span>';
var ICO_ASK = '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke-linecap="round" aria-hidden="true"><line class="wick" x1="8" y1="1.5" x2="8" y2="14.5"/><rect class="body" x="5" y="4.5" width="6" height="7" rx="1"/><line class="scan" x1="2" y1="8" x2="14" y2="8"/></svg>';
var ICO_BUILD = '<svg class="ico" viewBox="0 0 16 16" fill="none" stroke-linecap="round" aria-hidden="true"><path class="link" d="M3.5 12.5L12.5 3.5"/><circle class="node n1" cx="3.5" cy="12.5" r="2"/><circle class="node n2" cx="12.5" cy="3.5" r="2"/><circle class="pulse" cx="3.5" cy="12.5" r="1.3"/></svg>';
// ---- result cards for the Alert and Build jobs
function alertCard() { return '<div class="wchart wnote"><span class="wico" style="color:var(--alert)">' + RADAR + '</span><div><b>Watch set</b><span>Nifty above 25,000 · checked every 1-minute candle</span></div></div>'; }
var BELL = '<svg viewBox="0 0 24 24"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';
function pushNote() { return '<div class="dnote"><span class="rico">' + BELL + '</span><div><b>Nifty crossed above 25,000</b><span class="s">Last price 25,012</span></div><span class="when">now</span></div>'; }
function dashCard() {
  var R = [['Nifty', '24,548 – 24,612', 'Above range', 90], ['Bank Nifty', '52,010 – 52,236', 'Inside range', 50], ['Fin Nifty', '23,402 – 23,489', 'Below range', 10]];
  return '<div class="wchart wdash"><div class="wch wdh"><b>Opening-range dashboard</b><span>First 30 minutes</span></div>' + R.map(function (r) {
    return '<div class="wd-row"><div><b>' + r[0] + '</b><span>' + r[1] + '</span></div><div class="wd-g"><i data-to="' + r[3] + '"></i></div><span class="wd-b">' + r[2] + '</span></div>';
  }).join('') + '</div>';
}
function gauges(root) { root.querySelectorAll('.wd-g i').forEach(function (g) { g.style.left = g.dataset.to + '%'; }); }
var JOBS = [
  { id: 'ask', h: 360, label: 'Ask', line: 'Ask in plain words. See the code that ran.', color: '#2F6BE5', icon: ICO_ASK, q: 'Did Nifty break its first 30-minute range?', steps: [['Reading delayed candles', 'Read delayed candles', 'Nifty · 5 min', '2s'], ['Running code', 'Ran code', '12 lines', '1s']], l: 'Nifty · 5 min', r: 'Opening range: first 30 minutes', chart: candles, a: 'Yes. Nifty broke above the range at 10:00 and held above it.' },
  { id: 'alert', h: 316, label: 'Alert', line: 'Set a level. Get an email when it\u2019s hit.', color: '#E5642A', icon: RADAR, q: 'Tell me if Nifty crosses above 25,000.', steps: [['Setting up the watch', 'Set up the watch', 'Nifty above 25,000', '1s'], ['Scheduling the checks', 'Scheduled the checks', 'every minute', '1s']], card: alertCard, a: 'Done. I’ll keep watching, so you don’t have to.', after: pushNote },
  { id: 'build', h: 408, label: 'Build', line: 'Describe a dashboard. Get it built.', color: '#C0399B', icon: ICO_BUILD, q: 'Build a dashboard that tracks opening-range breaks across my watchlist.', steps: [['Reading your watchlist', 'Read your watchlist', '3 symbols', '1s'], ['Building the dashboard', 'Built the dashboard', '3 gauges', '2s']], card: dashCard, a: 'Here it is. It updates whenever the range window changes.' }
];
const SCENE = 10500;   // one box, start to finish; the single progress bar fills 1/3 of its length in this time

export function exampleHTML() {
  return `<div class="ex"><p class="ex-cap" aria-live="off">${JOBS[0].line}</p><div class="ac-ring"><div class="ac-win"><div class="wbar"><div class="jobs" role="tablist" aria-label="What you can do with /markets">${JOBS.map((j, i) => `<button type="button" role="tab" class="job" data-i="${i}" style="--c:${j.color}"><span class="job-ic">${j.icon}</span><b>${j.label}</b></button>`).join('')}</div><div class="job-bar" aria-hidden="true"><i></i></div></div><div class="wbody"></div></div></div></div>`;
}

let token = 0;
const sleep = (ms, t) => new Promise(res => setTimeout(() => res(t === token), ms));
function cardOf(j) { return j.card ? j.card() : chartCard(j, .84); }
function still(body, j) {   // the finished scene, no movement
  body.className = 'wbody';
  body.innerHTML = '<div class="wmsg" style="animation:none">' + esc(j.q) + '</div><div class="wsteps">' + j.steps.map(st => '<div class="wst" style="animation:none">' + stepDone(st) + '</div>').join('') + '</div>' + cardOf(j) + '<div class="wans" style="animation:none">' + esc(j.a) + '</div>' + (j.after ? j.after() : '');
  body.querySelectorAll('.wchart,.dnote').forEach(e => { e.style.animation = 'none'; });
  body.querySelectorAll('.cd,.fd').forEach(e => { e.style.animation = 'none'; e.style.opacity = 1; });
  body.querySelectorAll('.ln').forEach(e => { e.style.animation = 'none'; e.style.strokeDashoffset = 0; });
  gauges(body);
}
async function scene(root, i, t) {
  const j = JOBS[i], body = root.querySelector('.wbody'), t0 = Date.now();
  body.className = 'wbody'; body.innerHTML = '';
  if (!(await sleep(450, t))) return;
  body.insertAdjacentHTML('beforeend', '<div class="wmsg">' + esc(j.q) + '</div>');
  if (!(await sleep(500, t))) return;
  body.insertAdjacentHTML('beforeend', '<div class="wsteps"></div>'); const box = body.lastElementChild;
  for (let k = 0; k < j.steps.length; k++) {   // each step shimmers while it runs, then settles
    box.insertAdjacentHTML('beforeend', '<div class="wst">' + stepRun(j.steps[k]) + '</div>'); const row = box.lastElementChild;
    if (!(await sleep(k ? 650 : 900, t))) return;
    row.innerHTML = stepDone(j.steps[k]);
    if (!(await sleep(120, t))) return;
  }
  body.insertAdjacentHTML('beforeend', cardOf(j));
  if (body.querySelector('.wd-g')) { await sleep(60, t); gauges(body); }
  if (!(await sleep(1800, t))) return;
  body.insertAdjacentHTML('beforeend', '<div class="wans">' + words(j.a) + '</div>');
  if (j.after) { if (!(await sleep(900, t))) return; body.insertAdjacentHTML('beforeend', j.after()); }
  if (!(await sleep(Math.max(300, SCENE - 380 - (Date.now() - t0)), t))) return;
  body.classList.add('out'); await sleep(380, t);
}
function mark(root, i, animate) {   // the tab that is on, and the one bar along the window's top
  const jobs = root.querySelectorAll('.job'), fill = root.querySelector('.job-bar i'), W = root.querySelector('.wbar').getBoundingClientRect().width;
  root.querySelector('.wbody').style.height = JOBS[i].h + 'px';   // each tab's window is as tall as its own scene
  const cap = root.querySelector('.ex-cap'); if (cap.textContent !== JOBS[i].line) { cap.textContent = JOBS[i].line; if (cap.animate && !reduced) cap.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' }); }
  jobs.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); b.setAttribute('aria-selected', k === i); });
  const from = W * i / 3, to = W * (i + 1) / 3;
  root.querySelector('.job-bar').style.setProperty('--bw', W + 'px');
  fill.getAnimations().forEach(a => a.cancel());
  fill.style.width = (animate ? from : to) + 'px';
  if (animate && fill.animate) fill.animate([{ width: from + 'px' }, { width: to + 'px' }], { duration: SCENE - 380, easing: 'linear', fill: 'forwards' });
  else fill.style.width = to + 'px';
}
export function playExample(root) {   // plays while the page is open; stops if the card is replaced
  const body = root.querySelector('.wbody'); if (!body) return;
  const t = ++token;
  const jump = i => {
    const tk = ++token;
    mark(root, i, !reduced);
    if (reduced) { still(body, JOBS[i]); return; }
    (async () => { let k = i; while (tk === token && body.isConnected) { await scene(root, k, tk); if (tk !== token) return; k = (k + 1) % 3; mark(root, k, true); } })();
  };
  root.querySelectorAll('.job').forEach((b, i) => b.addEventListener('click', () => jump(i)));
  jump(0);
}

