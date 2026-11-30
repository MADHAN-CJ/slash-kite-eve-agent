export function mountHero(root, scope) {
  const {
    setTimeout,
    clearTimeout,
    setInterval,
    requestAnimationFrame,
    addEventListener,
    observeIntersection,
    whenFontsReady,
  } = scope;
  /* hero.js: the hero. Depth book, Receipt pulse, the playground (sample answers as of the 21 Nov close), fitPage(). */
  const $ = (selector) => root.querySelector(selector);
  const $$ = (selector) => [...root.querySelectorAll(selector)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Narrow desktop windows (like the app's side pane) get the 1440 layout scaled down,
   so the order book stays visible. Phones and touch screens keep the responsive layout.
   Add ?fit=0 to turn this off. */
  /* On touch screens, wide content can stretch innerWidth past the real screen at load, so cap it. */
  let Z = 1;
  const EW = () =>
    (matchMedia('(pointer:coarse)').matches ? Math.min(innerWidth, screen.width || innerWidth) : innerWidth) /
    Z;
  function fitPage() {
    const desk =
      !matchMedia('(pointer:coarse)').matches &&
      innerWidth >= 600 &&
      innerWidth < 1240 &&
      !/[?&]fit=0/.test(location.search);
    Z = desk ? innerWidth / 1440 : 1;
    document.documentElement.style.zoom = Z === 1 ? '' : Z;
    const w = EW(),
      c = document.documentElement.classList;
    c.toggle('lt1100', w < 1100);
    c.toggle('lt980', w < 980);
    c.toggle('lt820', w < 820);
  }
  fitPage();
  addEventListener('resize', fitPage);

  /* ---------- sample questions (all numbers made up) ----------
   Each run is four real objects: the program the agent wrote (code), what it read on
   /markets (raw, never sent), what it printed (out = stdout, the only thing the agent
   gets back), and the answer the agent gives. */
  const Q = {
    support: {
      mode: 'ask',
      chip: 'Where are the key support levels for Reliance?',
      q: 'Where are the key support levels for Reliance?',
      ans: 'Reliance has support at <b>₹1,488</b> and <b>₹1,452</b>. The last close, ₹1,521, is 2.2% above the nearer one.',
      meta: 'RELIANCE · NSE · daily · 6 months',
      rows: [
        ['Support 1', 'Held three tests since September', '₹1,488', 'n'],
        ['Support 2', 'Last swing low, 22 Oct', '₹1,452', 'n'],
        ['Last close', 'Up 0.6% on the day', '₹1,521', 'u'],
      ],
      chart: {
        title: 'RELIANCE · 1D',
        base: 1480,
        vol: 0.012,
        n: 56,
        seed: 5,
        trend: 0.0006,
        pdl: 1488,
        lvlLabel: 'support',
        sub: 'support dashed',
      },
      chartIn: true,
      tool: 'run_python',
      t: '0.5s',
      tok: 34,
      read: '124 daily candles',
      size: '0.3 MB',
      short: '124 candles',
      code: `from markets import candles, swing_lows

d = candles("RELIANCE", "1d", months=6)
lows = swing_lows(d, window=5)
levels = lows.cluster(tolerance=0.006).top(2)

print("support_1", levels[0].price, f"tests={levels[0].touches}")
print("support_2", levels[1].price, f"tests={levels[1].touches}")
print("last     ", d.close[-1])
print("gap_pct  ", f"{d.close[-1] / levels[0].price - 1:.1%}")`,
      out: `support_1 1488.0 tests=3
support_2 1452.0 tests=2
last      1521.0
gap_pct   2.2%`,
      raw: {
        cols: ['date', 'open', 'high', 'low', 'close'],
        rows: [
          ['2026-05-21', '1,412', '1,426', '1,401', '1,419'],
          ['2026-05-22', '1,419', '1,431', '1,410', '1,428'],
          ['2026-05-25', '1,428', '1,433', '1,414', '1,417'],
          ['2026-05-26', '1,417', '1,440', '1,415', '1,436'],
        ],
        more: '+ 120 more rows',
      },
      cap: '<b>124 daily candles, 0.3 MB.</b> The levels were found here. Your agent got two prices, not the candles.',
    },
    pdh: {
      mode: 'watch',
      chip: 'Alert me when NIFTY breaks its previous day’s high',
      q: 'Alert me when NIFTY breaks its previous day’s high',
      ans: 'Watch set. It checks every 5 minutes, 9:15 to 15:30. Yesterday’s high was <b>26,184</b>.',
      meta: 'NIFTY 50 · NSE · 5m · keeps running after this chat closes',
      rows: [
        ['Last check 14:15', 'Nifty 26,112, below the high. Not hit.', 'waiting', 'n'],
        ['Next check 14:20', 'Same script, on a schedule', 'in 3m', 'n'],
        ['Sends to', 'Your email', '1 place', 'n'],
      ],
      chart: {
        title: 'NIFTY 50 · 5M',
        base: 26080,
        vol: 0.0012,
        n: 56,
        seed: 13,
        trend: 0.00005,
        pdl: 26184,
        lvlLabel: 'yesterday’s high',
        sub: 'yesterday’s high dashed',
      },
      chartIn: true,
      tool: 'create_alert',
      t: '0.4s',
      tok: 40,
      read: '2 reads, every 5 min',
      size: 'each check',
      short: '2 reads / check',
      code: `from markets import candles, quote, watch

@watch("5m", between=("09:15", "15:30"))
def above_pdh():
    pdh = candles("NIFTY 50", "1d", n=2).high[-2]
    ltp = quote("NIFTY 50").ltp
    if ltp > pdh:
        return f"Nifty {ltp} broke yesterday's high {pdh}"`,
      out: `watch  above_pdh
every  5m, 09:15–15:30
pdh    26184.0
14:15  26112.0 · not hit
next   14:20`,
      raw: {
        cols: ['read', 'open', 'high', 'low', 'close'],
        rows: [
          ['yesterday', '26,020', '26,184', '25,968', '26,141'],
          ['today 14:10', '26,098', '26,121', '26,090', '26,108'],
          ['today 14:15', '26,108', '26,118', '26,101', '26,112'],
        ],
        more: 'same 2 reads again at 14:20',
      },
      cap: '<b>2 reads per check.</b> Read here every 5 minutes, after this chat closes too. You only hear from it when it hits.',
    },
    chain: {
      mode: 'ask',
      chip: 'Analyse the NIFTY option chain',
      q: 'Analyse the NIFTY option chain',
      ans: 'Puts outweigh calls: PCR is <b>1.18</b>. The biggest call OI sits at <b>26,500</b> and the biggest put OI at <b>25,800</b>, so that is the range writers are defending. Max pain is 26,100.',
      meta: 'NIFTY · weekly options · spot 26,072',
      rows: [
        ['PCR (OI)', 'Put OI ÷ call OI, whole chain', '1.18', 'u'],
        ['Call wall', 'Highest call OI, 52.4L', '26,500', 'n'],
        ['Put wall', 'Highest put OI, 61.8L', '25,800', 'n'],
      ],
      chart: {
        title: 'NIFTY 50 · 1H',
        base: 25980,
        vol: 0.0025,
        n: 48,
        seed: 3,
        trend: 0.0002,
        band: [25800, 26500],
        bandLabel: 'put wall to call wall',
        sub: 'put wall to call wall shaded',
      },
      chartIn: true,
      tool: 'run_python',
      t: '0.8s',
      tok: 44,
      read: '182 strikes, the full chain',
      size: '0.9 MB',
      short: '182 strikes',
      code: `from markets import chain

ch = chain("NIFTY", expiry="weekly")
pcr = ch.pe.oi.sum() / ch.ce.oi.sum()

print("spot     ", ch.spot)
print("pcr      ", round(pcr, 2))
print("call_wall", ch.ce.oi.idxmax(), ch.ce.oi.max())
print("put_wall ", ch.pe.oi.idxmax(), ch.pe.oi.max())
print("max_pain ", ch.max_pain())`,
      out: `spot      26072.4
pcr       1.18
call_wall 26500 5240000
put_wall  25800 6180000
max_pain  26100`,
      raw: {
        cols: ['strike', 'ce ltp', 'ce oi', 'pe ltp', 'pe oi'],
        rows: [
          ['25,800', '318', '12.6L', '46', '61.8L'],
          ['26,000', '178', '34.2L', '104', '48.9L'],
          ['26,100', '121', '39.7L', '148', '35.1L'],
          ['26,500', '22', '52.4L', '452', '8.3L'],
        ],
        more: '+ 178 more strikes',
      },
      cap: '<b>182 strikes, 0.9 MB.</b> The whole chain was read here. Your agent got five numbers, not the chain.',
    },
    cmp: {
      mode: 'ask',
      chip: 'Compare TCS and Infosys over the last 3 months',
      q: 'Compare TCS and Infosys over the last 3 months',
      ans: 'Infosys did better: <b>+6.8%</b> against TCS’s <b>+2.1%</b> over 3 months. TCS moved less, with smaller daily swings.',
      meta: 'TCS vs INFY · NSE · daily · 3 months',
      rows: [
        ['INFY', 'Return, 3 months', '+6.8% ▲', 'u'],
        ['TCS', 'Return, 3 months', '+2.1% ▲', 'u'],
        ['Daily swing', 'Std dev: TCS 1.1%, INFY 1.4%', 'TCS calmer', 'n'],
      ],
      chart: {
        title: 'INFY · 1D',
        base: 1488,
        vol: 0.012,
        n: 56,
        seed: 17,
        trend: 0.0012,
        sub: 'INFY, the stronger of the two',
      },
      chartIn: true,
      tool: 'run_python',
      t: '0.6s',
      tok: 36,
      read: '124 daily candles, 2 stocks',
      size: '0.3 MB',
      short: '124 candles',
      code: `from markets import candles

t = candles("TCS", "1d", months=3)
i = candles("INFY", "1d", months=3)

for name, d in (("TCS", t), ("INFY", i)):
    ret = d.close[-1] / d.close[0] - 1
    vol = d.close.pct_change().std()
    print(f"{name:<5}", f"{ret:+.1%}", f"vol {vol:.1%}")
print("leader", "INFY" if i.close[-1] / i.close[0] > t.close[-1] / t.close[0] else "TCS")`,
      out: `TCS   +2.1% vol 1.1%
INFY  +6.8% vol 1.4%
leader INFY`,
      raw: {
        cols: ['date', 'TCS close', 'INFY close', 'TCS %', 'INFY %'],
        rows: [
          ['2026-08-21', '3,142', '1,488', '0.0%', '0.0%'],
          ['2026-09-19', '3,096', '1,522', '−1.5%', '+2.3%'],
          ['2026-10-17', '3,184', '1,561', '+1.3%', '+4.9%'],
          ['2026-11-21', '3,208', '1,589', '+2.1%', '+6.8%'],
        ],
        more: '+ 120 more rows',
      },
      cap: '<b>124 daily candles, 0.3 MB.</b> Both stocks were read here. Your agent got three lines.',
    },
  };
  const ORDER = ['support', 'pdh', 'chain', 'cmp'];
  /* One box: each answer offers to keep watching. Same script, on a schedule. */
  const KEEP = {
    support: ['Tell me when Reliance closes below ₹1,488', 'Checks at the close every trading day.'],
    pdh: [null, 'Keeps running after this chat closes.'],
    chain: ['Tell me if the NIFTY PCR drops below 1', 'Checks every 15 min until expiry.'],
    cmp: ['Tell me if TCS starts beating Infosys', 'Checks at the close every trading day.'],
  };

  /* ---------- Past date: answers as of a fixed past close, so no "sample" label is needed ----------
   TODO(Raunaq): these numbers are still the made-up ones. Replace every value below with a
   real /markets run for the close on Fri 21 Nov 2026 before this goes anywhere public.
   Only the fields listed here change; code, chart and everything else come from Q. */
  const PAST_DATE = 'Fri 21 Nov 2026';
  const PAST = {
    support: {
      ans: 'At the 21 Nov close, Reliance had support at <b>₹1,488</b> and <b>₹1,452</b>. It closed at ₹1,521, 2.2% above the nearer one.',
      rows: [
        ['Support 1', 'Held three tests since September', '₹1,488', 'n'],
        ['Support 2', 'Last swing low, 22 Oct', '₹1,452', 'n'],
        ['Close, 21 Nov', 'Up 0.6% on the day', '₹1,521', 'u'],
      ],
      out: `support_1 1488.0 tests=3
support_2 1452.0 tests=2
last      1521.0
gap_pct   2.2%`,
    },
    pdh: {
      ans: 'This watch fired on Wed 19 Nov at 10:35. Nifty traded <b>26,231</b>, above Tuesday’s high of 26,184.',
      meta: 'NIFTY 50 · NSE · 5m · still running',
      rows: [
        ['19 Nov, 10:35', 'Traded 26,231, above the high. Hit.', 'sent', 'u'],
        ['Sent to', 'Your email', '1 place', 'n'],
        ['Still watching', 'Same script, every 5 minutes', 'on', 'n'],
      ],
      out: `watch  above_pdh
fired  2026-11-19 10:35
ltp    26231.0 > pdh 26184.0
sent   email`,
    },
    chain: {
      ans: 'At the 21 Nov close, puts outweighed calls: PCR was <b>1.18</b>. The biggest call OI sat at <b>26,500</b> and the biggest put OI at <b>25,800</b>. Max pain was 26,100.',
      rows: [
        ['PCR (OI)', 'Put OI ÷ call OI, 21 Nov close', '1.18', 'u'],
        ['Call wall', 'Highest call OI, 52.4L', '26,500', 'n'],
        ['Put wall', 'Highest put OI, 61.8L', '25,800', 'n'],
      ],
      out: `spot      26072.4
pcr       1.18
call_wall 26500 5240000
put_wall  25800 6180000
max_pain  26100`,
    },
    cmp: {
      ans: 'From 21 Aug to the 21 Nov close, Infosys returned <b>+6.8%</b> against TCS’s <b>+2.1%</b>. TCS moved less, with smaller daily swings.',
      rows: [
        ['INFY', 'Return, 21 Aug to 21 Nov', '+6.8% ▲', 'u'],
        ['TCS', 'Return, 21 Aug to 21 Nov', '+2.1% ▲', 'u'],
        ['Daily swing', 'Std dev: TCS 1.1%, INFY 1.4%', 'TCS calmer', 'n'],
      ],
      out: `TCS   +2.1% vol 1.1%
INFY  +6.8% vol 1.4%
leader INFY`,
    },
  };
  const W = {};
  const EYE = `<svg class="i" viewBox="0 0 24 24"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></svg>`;
  function keepHTML(d, key) {
    const k = KEEP[key],
      on = W[key] || d.mode === 'watch';
    return on
      ? `<div class="keep on"><button tabindex="-1">${EYE}Watching</button><span>${k[1]}</span></div>`
      : `<div class="keep"><button>${EYE}Keep watching</button><span>${k[0]}</span></div>`;
  }

  /* ---------- seeded random, so charts look the same every load ---------- */
  function rng(s) {
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /* ---------- candlestick chart ---------- */
  function chartSVG(c, W = 640, H = 270) {
    const r = rng(c.seed),
      bars = [];
    let p = c.base;
    for (let i = 0; i < c.n; i++) {
      let o = p;
      if (c.gaps && c.gaps.includes(i)) o = p * (1 - 0.011 - r() * 0.008);
      const ch =
        (r() - 0.5) * 2 * c.vol + (c.trend || 0) + (c.gaps && c.gaps.includes(i) ? (r() - 0.4) * c.vol : 0);
      const cl = o * (1 + ch),
        hi = Math.max(o, cl) * (1 + r() * c.vol * 0.6),
        lo = Math.min(o, cl) * (1 - r() * c.vol * 0.6);
      bars.push({ o, c: cl, h: hi, l: lo });
      p = cl;
    }
    let mn = Math.min(...bars.map((b) => b.l)),
      mx = Math.max(...bars.map((b) => b.h));
    if (c.pdl) {
      mn = Math.min(mn, c.pdl * 0.999);
    }
    if (c.band) {
      mn = Math.min(mn, c.band[0]);
      mx = Math.max(mx, c.band[1]);
    }
    const pad = (mx - mn) * 0.08;
    mn -= pad;
    mx += pad;
    const L = 8,
      R = 58,
      T = 10,
      B = 22,
      cw = (W - L - R) / c.n,
      y = (v) => T + ((mx - v) / (mx - mn)) * (H - T - B);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.title} candlestick chart">`;
    for (let k = 0; k <= 4; k++) {
      const v = mn + ((mx - mn) * k) / 4,
        yy = y(v);
      s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--line)" />`;
      s += `<text x="${W - R + 6}" y="${yy + 3}" font-size="9.5" fill="var(--axis)" font-family="ui-monospace,Menlo,monospace">${Math.round(v).toLocaleString('en-IN')}</text>`;
    }
    if (c.band) {
      const x0 = L + cw * (c.n - 10);
      s += `<rect x="${x0}" y="${y(c.band[1])}" width="${W - R - x0}" height="${y(c.band[0]) - y(c.band[1])}" fill="rgba(61,107,255,.13)" stroke="rgba(140,184,255,.4)" stroke-dasharray="3 3"/>`;
      s += `<text x="${x0 + 6}" y="${y(c.band[1]) + 13}" font-size="10" fill="var(--sky)" font-family="TS,system-ui">${c.bandLabel || '±1.1% by expiry'}</text>`;
    }
    if (c.pdl) {
      const yy = y(c.pdl);
      s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--peach)" stroke-dasharray="5 4"/>`;
      s += `<rect x="${W - R + 2}" y="${yy - 8}" width="54" height="16" rx="4" fill="var(--peach)"/><text x="${W - R + 6}" y="${yy + 3.5}" font-size="9.5" font-weight="600" fill="#0B0D10" font-family="ui-monospace,Menlo,monospace">${c.pdl.toLocaleString('en-IN')}</text>`;
      s += `<text x="${L + 4}" y="${yy - 6}" font-size="10" fill="var(--peach)" font-family="TS,system-ui">${c.lvlLabel || 'yesterday’s low'}</text>`;
    }
    bars.forEach((b, i) => {
      const x = L + cw * i + cw / 2,
        up = b.c >= b.o,
        col = up ? '#00A83C' : '#EF5350',
        bw = Math.max(2, cw * 0.62);
      s += `<line x1="${x}" x2="${x}" y1="${y(b.h)}" y2="${y(b.l)}" stroke="${col}" stroke-width="1"/>`;
      s += `<rect x="${x - bw / 2}" y="${y(Math.max(b.o, b.c))}" width="${bw}" height="${Math.max(1, Math.abs(y(b.o) - y(b.c)))}" fill="${col}" rx="1"/>`;
      if (c.gaps && c.gaps.includes(i)) {
        s += `<path d="M${x - 4} ${y(b.l) + 12} L${x + 4} ${y(b.l) + 12} L${x} ${y(b.l) + 6}Z" fill="${up ? 'var(--upt)' : 'var(--downt)'}"/>`;
      }
    });
    if (c.ema) {
      const k = 2 / (c.ema + 1);
      let e = bars[0].c,
        pts = [];
      bars.forEach((b, i) => {
        e = b.c * k + e * (1 - k);
        pts.push(`${L + cw * i + cw / 2},${y(e)}`);
      });
      s += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--sky)" stroke-width="1.6"/>`;
    }
    const last = bars[bars.length - 1],
      ly = y(last.c),
      up = last.c >= last.o;
    s += `<rect x="${W - R + 2}" y="${ly - 8}" width="54" height="16" rx="4" fill="${up ? '#00A83C' : '#EF5350'}"/><text x="${W - R + 6}" y="${ly + 3.5}" font-size="9.5" font-weight="600" fill="#fff" font-family="ui-monospace,Menlo,monospace">${Math.round(last.c).toLocaleString('en-IN')}</text>`;
    return s + '</svg>';
  }

  /* ---------- render a question ---------- */
  let cur = 'support',
    dataMode = 'del';
  let t1 = 'answer';
  const asOf = () => `As of ${PAST_DATE} close`;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  /* tiny Python highlighter: strings, keywords, decorators, numbers, calls */
  function hl(src) {
    return esc(src).replace(
      /(f?"[^"\n]*")|\b(from|import|def|if|return)\b|(@\w+)|(\b\d+\.?\d*\b)|\b([A-Za-z_]\w*)(?=\()/g,
      (m, s, k, dc, n, f) =>
        s
          ? `<span class="st">${s}</span>`
          : k
            ? `<span class="kw">${k}</span>`
            : dc
              ? `<span class="kw">${dc}</span>`
              : n
                ? `<span class="nu">${n}</span>`
                : `<span class="fn">${f}</span>`,
    );
  }
  const nl = (s) => s.split('\n').length;
  /* ---------- the answer, then a chart that marks what the code counted ----------
   These notes match PAST, so update both when the real numbers go in. */
  const NOTE = {
    support: 'dashed: ₹1,488, the support the code found',
    pdh: 'dashed: yesterday’s high, checked every 5 min',
    chain: 'shaded: 25,800 put wall to 26,500 call wall',
    cmp: 'INFY daily, the stronger of the two',
  };
  const card = (d) =>
    `<div class="ans"><p>${d.ans}</p><div class="meta"><span>${d.meta}</span><span>·</span><span>${asOf()}</span></div>${keepHTML(d, cur)}</div>`;
  const answerBlock = (d) => card(d);
  /* The chart under the answer is commented out for now. To restore it, make answerBlock return card(d) + this:
    `<div class="mini"><div class="chart"><div class="ch"><b>${d.chart.title}</b><span>${NOTE[cur]}</span></div>${EW() < 820 ? chartSVG(d.chart, 400, 190) : chartSVG(d.chart, 640, 124)}</div></div>`
     (phones get a taller shape, so it isn't a thin strip) */
  const codePre = (d) => `<pre class="code">${hl(d.code)}</pre>`;
  const soPre = (d) => `<pre class="so">${esc(d.out)}</pre>`;

  /* Exa's layout: Answer / Output / Code. Output is the raw stdout, like Exa's JSON tab. */
  const VIEW = {
    head: (d) =>
      `<div class="tabs" id="tabs">${[
        ['answer', 'Answer'],
        ['output', 'Output'],
        ['code', 'Code'],
      ]
        .map(([k, l]) => `<button data-t="${k}" class="${k === t1 ? 'on' : ''}">${l}</button>`)
        .join('')}</div><span class="ran">ran once · ${d.t}</span>`,
    body: (d) => `<div class="pane${t1 === 'answer' ? ' on' : ''}" data-p="answer">${answerBlock(d)}</div>
    <div class="pane${t1 === 'output' ? ' on' : ''}" data-p="output">${soPre(d)}<p class="codefoot">This is everything your agent got back.</p></div>
    <div class="pane${t1 === 'code' ? ' on' : ''}" data-p="code">${codePre(d)}<p class="codefoot">Your agent wrote this. It ran once on /markets, next to the data.</p></div>`,
    foot: (d) =>
      `<div class="foot2"><span>read here <b>${d.short} · ${d.size}</b></span><span class="to">sent to your agent <b>${nl(d.out)} lines · ${d.tok} tokens</b></span></div>`,
  };
  function render(key) {
    const d = { ...Q[key], ...PAST[key] };
    cur = key;
    /* the chip says how the agent read the question */
    const sc = $('#schip'),
      w = d.mode === 'watch';
    sc.classList.toggle('w', w);
    sc.innerHTML = w
      ? `${EYE}Watch`
      : `<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>Search markets`;
    $('#ohead').innerHTML = VIEW.head(d);
    $('#obody').innerHTML = VIEW.body(d);
    $('#ofoot').innerHTML = VIEW.foot(d);
    $$('#tabs button').forEach(
      (b) =>
        (b.onclick = () => {
          t1 = b.dataset.t;
          render(cur);
        }),
    );
    $$('.keep:not(.on) button').forEach(
      (b) =>
        (b.onclick = () => {
          W[cur] = 1;
          b.closest('.keep').outerHTML = keepHTML(d, cur);
          const pg = $('#pg');
          pg.classList.toggle('pulse', false);
          void pg.offsetWidth;
          pg.classList.add('pulse');
        }),
    );
    $$('.try').forEach((b) => b.classList.toggle('on', b.dataset.k === key));
  }
  function showCode() {
    t1 = 'code';
    render(cur);
  }
  let typing = 0;
  function ask(key) {
    const d = Q[key],
      inp = $('#q'),
      my = ++typing;
    if (RM) {
      inp.value = d.q;
      run(key);
      return;
    }
    inp.value = '';
    let i = 0;
    (function t() {
      if (my !== typing) return;
      inp.value = d.q.slice(0, ++i);
      if (i < d.q.length) setTimeout(t, 16 + Math.random() * 22);
      else setTimeout(() => run(key), 250);
    })();
  }
  function run(key) {
    const p = $('#panes');
    $('#runline').textContent =
      Q[key].mode === 'watch' ? 'Setting up the watch next to the data…' : 'Running next to the data…';
    p.classList.add('busy');
    DEPTH.fx('start', key);
    setTimeout(
      () => {
        render(key);
        p.classList.toggle('busy', false);
        DEPTH.fx('done', key);
        AUTO.ran();
      },
      RM ? 0 : 850,
    );
  }

  /* ---------- wiring ---------- */
  $('#tries').innerHTML = ORDER.map((k) => `<button class="try" data-k="${k}">${Q[k].chip}</button>`).join(
    '',
  );
  $$('.try').forEach(
    (b) =>
      (b.onclick = () => {
        AUTO.stop();
        ask(b.dataset.k);
      }),
  );
  $('#clr').onclick = () => {
    typing++;
    $('#q').value = '';
    $('#q').focus();
  };
  function submit() {
    const v = $('#q').value.trim().toLowerCase();
    if (!v) return;
    const k =
      ORDER.find((k) => Q[k].q.toLowerCase() === v) ||
      (/watch|alert|ping|tell me|notify|break/.test(v)
        ? 'pdh'
        : /straddle|option|chain|pcr|\boi\b/.test(v)
          ? 'chain'
          : /compare|\bvs\b|versus|infosys|infy|tcs/.test(v)
            ? 'cmp'
            : 'support');
    t1 = 'answer';
    run(k);
  }
  $('#go').onclick = submit;
  $('#q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });
  $$('#data .opt').forEach(
    (b) =>
      (b.onclick = () => {
        dataMode = b.dataset.d;
        $$('#data .opt').forEach((x) => x.classList.toggle('on', x === b));
        const brk = dataMode === 'brk',
          h = $('#hold');
        h.disabled = !brk;
        h.title = brk ? 'Your Kite holdings, read-only' : 'Log in with Kite';
        if (!brk) h.classList.toggle('on', false);
        $('#dnote').innerHTML = brk
          ? '<b>Real-time, through your Zerodha account.</b> Plus your holdings, read-only.'
          : 'Free. NSE and MCX, 15 minutes behind.';
        render(cur);
      }),
  );
  $$('#mkts .opt').forEach(
    (b) =>
      (b.onclick = () => {
        if (!b.disabled) b.classList.toggle('on');
      }),
  );
  $('.set .foot .sq').onclick = showCode;
  /* R runs the current question again */
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
    if (e.key === 'r' || e.key === 'R') {
      AUTO.stop();
      ask(cur);
    }
  });

  /* ---------- Exa's fit rule: headline about 1.08x the playground width, one line ---------- */
  function fitH1() {
    const h = $('#h1');
    h.style.fontSize = '';
    if (EW() <= 820) return;
    const target = Math.min($('#pg').offsetWidth * 1.08, EW() - 48),
      w = h.scrollWidth;
    h.style.fontSize = Math.max(44, Math.min(76, (63.2 * target) / w)) + 'px';
  }
  addEventListener('resize', fitH1);
  whenFontsReady(fitH1);
  fitH1();

  /* =====================================================================
   Depth: a Nifty futures order book. All numbers made up.
   ===================================================================== */
  const fmt = (n) => Math.round(n).toLocaleString('en-IN');
  const DEPTH = (() => {
    /* Desktop: full-width book, hero in the valley.
     Phone: a short band where the "Connect your AI" button sits in the spread.
     On each run: a blue wave leaves the playground, then a receipt shows what was
     read on /markets and what went to the agent. */
    const cv = $('#depth'),
      ctx = cv.getContext('2d'),
      N = 80,
      STEP = 0.5,
      BAND = 130;
    let W,
      H,
      mid = 25999.75,
      bq = [],
      aq = [],
      bt = [],
      at = [],
      ready = false,
      mob = false;
    const ev = { start: -1e9, done: -1e9, key: 'support', busy: false };
    const RECEIPT = {
      support: ['124 daily candles · 0.3 MB', '4 lines · 34 tokens', '124 candles', '34 tokens'],
      pdh: ['5-min reads, every check', '1 message when it hits', 'every 5 min', '1 alert'],
      chain: ['182 strikes, the full chain', '5 lines · 44 tokens', '182 strikes', '44 tokens'],
      cmp: ['124 daily candles · 0.3 MB', '3 lines · 36 tokens', '124 candles', '36 tokens'],
    };
    const now = () => performance.now(),
      clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v),
      ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
    // A still book has stable levels across renders in reduced-motion mode.
    let seed = 42;
    const random = RM ? () => (seed = (seed * 16807) % 2147483647) / 2147483647 : Math.random;
    const q0 = (i) => (400 + random() * 900) * (1 + i / 40) * (random() < 0.06 ? 4 : 1);
    for (let i = 0; i < N; i++) {
      bq[i] = bt[i] = q0(i);
      aq[i] = at[i] = q0(i);
    }
    function place() {
      mob = document.documentElement.classList.contains('lt1100');
      if (!mob) {
        cv.style.top = cv.style.height = cv.style.bottom = '';
        return;
      }
      const hr = $('.hero').getBoundingClientRect(),
        br = $('.cta .btn').getBoundingClientRect();
      cv.style.top = br.bottom - hr.top + 2 - BAND + 'px';
      cv.style.height = BAND + 'px';
      cv.style.bottom = 'auto';
    }
    function size() {
      place();
      const d = devicePixelRatio || 1;
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W) return;
      cv.width = W * d;
      cv.height = H * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ready = true;
    }
    /* a bright band moving outward: f = front position 0..1, d = level position 0..1 */
    const band = (d, f, w = 0.1) =>
      f < 0 || f > 1.4 ? 0 : Math.exp(-(((d - f) / w) ** 2)) * (1 - clamp(f) * 0.3);
    function side(q, dir, col, fill) {
      const t = now(),
        n = mob ? 28 : N,
        cx = W / 2,
        gap = mob ? $('.cta .btn').offsetWidth / 2 + 12 : 24,
        sx = (cx - gap) / n,
        base = mob ? H - 2 : H - 26,
        tall = mob ? 0.82 : 0.78;
      const hole = mob ? gap : Math.min(cx - 60, 430),
        xs = (i) => cx + dir * (gap + i * sx),
        dOf = (i) => clamp((Math.abs(xs(i) - cx) - hole) / Math.max(1, cx - hole));
      const fw = (t - ev.start) / 1100; /* wave front after a run starts */
      const raw = [];
      q.slice(0, n).reduce((s, v, i) => (raw[i] = s + v), 0);
      const max = Math.max(raw[n - 1], 1);
      const gl = [];
      for (let i = 0; i < n; i++) gl.push(band(dOf(i), fw));
      const cum = raw,
        Y = (i) => base - (cum[i] / max) * (H * tall);
      const g = ctx.createLinearGradient(0, base - H * tall, 0, base);
      g.addColorStop(0, fill);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.moveTo(cx + dir * gap, base);
      let y = base;
      for (let i = 0; i < n; i++) {
        const x = xs(i);
        ctx.lineTo(x, y);
        y = Y(i);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(xs(n), y);
      ctx.lineTo(xs(n), base);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      /* glow: light passing through the book */
      ctx.save();
      ctx.shadowColor = 'rgba(140,184,255,.9)';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      for (let i = 0; i < n; i++) {
        const e = gl[i];
        if (e < 0.03) continue;
        const x0 = xs(i),
          x1 = xs(i + 1),
          yy = Y(i),
          yp = i ? Y(i - 1) : base;
        ctx.fillStyle = `rgba(61,107,255,${e * 0.22})`;
        ctx.fillRect(Math.min(x0, x1), yy, Math.abs(x1 - x0), base - yy);
        ctx.strokeStyle = `rgba(170,205,255,${e})`;
        ctx.beginPath();
        ctx.moveTo(x0, yp);
        ctx.lineTo(x0, yy);
        ctx.lineTo(x1, yy);
        ctx.stroke();
      }
      ctx.restore();
      ctx.font = '10.5px ui-monospace,Menlo,monospace';
      /* Receipt: what stayed here vs what went to the agent */
      const r = RECEIPT[ev.key],
        ra = Math.min(clamp((t - ev.done - 150) / 300), clamp((4800 - (t - ev.done)) / 600));
      if (mob) {
        ctx.textAlign = dir < 0 ? 'left' : 'right';
        if (ra > 0) {
          ctx.fillStyle = `rgba(170,205,255,${ra})`;
          ctx.fillText(dir < 0 ? `read ${r[2]}` : `sent ${r[3]}`, dir < 0 ? 4 : W - 4, 10);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,.42)';
          ctx.fillText(
            `${dir < 0 ? 'BIDS' : 'ASKS'} ${(raw[n - 1] / 1e5).toFixed(2)}L`,
            dir < 0 ? 4 : W - 4,
            10,
          );
        }
        return raw[n - 1];
      }
      /* biggest wall gets a label (hidden while a receipt shows) */
      if (ra > 0) return raw[n - 1];
      const vis = (i) => Math.abs(gap + i * sx) > Math.min(cx - 60, 500);
      let w = -1;
      q.forEach((v, i) => {
        if (vis(i) && (w < 0 || v > q[w])) w = i;
      });
      if (w < 0) w = N - 1;
      const wx = xs(w),
        wy = Y(w),
        px = mid + dir * (STEP / 2 + w * STEP);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.5, 0, 7);
      ctx.fill();
      const lab = `wall ${fmt(px)} · ${(q[w] / 1000).toFixed(1)}k`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(lab).width + 12;
      const lx = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, wx));
      ctx.fillStyle = 'rgba(15,17,20,.92)';
      ctx.fillRect(lx - tw / 2, wy - 26, tw, 17);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillText(lab, lx, wy - 13);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.textAlign = 'center';
      for (let i = 10; i < N; i += 20)
        ctx.fillText(fmt(mid + dir * (STEP / 2 + i * STEP)), cx + dir * (gap + i * sx), H - 8);
      return raw[n - 1];
    }
    function draw() {
      if (!ready) return;
      ctx.clearRect(0, 0, W, H);
      if (!mob) {
        ctx.strokeStyle = 'rgba(255,255,255,.05)';
        ctx.lineWidth = 1;
        for (let k = 1; k < 5; k++) {
          const y = H - 26 - (k * (H * 0.78)) / 4;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      }
      const b = side(bq, -1, 'rgba(63,207,114,.75)', 'rgba(0,168,60,.22)'),
        a = side(aq, 1, 'rgba(255,122,119,.75)', 'rgba(239,83,80,.2)');
      $('#bidbrk').textContent = `[ NIFTY FUT · BIDS ${(b / 1e5).toFixed(2)}L ]`;
      $('#askbrk').textContent =
        `[ ASKS ${(a / 1e5).toFixed(2)}L · ${PAST_DATE.slice(4).toUpperCase()} CLOSE ]`;
    }
    let t = 0;
    function tick() {
      if (mob && ++t % 10 === 0) size(); /* keep the band on the button if the layout moves */
      for (let k = 0; k < 8; k++) {
        const i = (Math.random() * N) | 0;
        bt[i] = q0(i);
        const j = (Math.random() * N) | 0;
        at[j] = q0(j);
      }
      for (let i = 0; i < N; i++) {
        bq[i] += (bt[i] - bq[i]) * 0.12;
        aq[i] += (at[i] - aq[i]) * 0.12;
      }
      if (Math.random() < 0.03) {
        const up = Math.random() < 0.5;
        mid += up ? STEP : -STEP;
        if (up) {
          bq.unshift(aq.shift());
          bt.unshift(at.shift());
          bq.pop();
          bt.pop();
          aq.push(q0(N));
          at.push(aq[N - 1]);
        } else {
          aq.unshift(bq.shift());
          at.unshift(bt.shift());
          aq.pop();
          at.pop();
          bq.push(q0(N));
          bt.push(bq[N - 1]);
        }
      }
      if (RM) draw();
    }
    function loop() {
      draw();
      requestAnimationFrame(loop);
    }
    let rt = 0;
    function fx(type, key) {
      if (RM) return;
      ev.key = key;
      ev[type] = now();
      ev.busy = type === 'start';
      const rl = $('#rl'),
        rr = $('#rr');
      clearTimeout(rt);
      rl.classList.remove('on');
      rr.classList.remove('on');
      if (type === 'done') {
        const r = RECEIPT[key];
        rl.innerHTML = `<small>Read on /markets</small>${r[0]}`;
        rr.innerHTML = `<small>Sent to your agent</small>${r[1]}`;
        setTimeout(() => {
          rl.classList.add('on');
          rr.classList.add('on');
        }, 150);
        rt = setTimeout(() => {
          rl.classList.remove('on');
          rr.classList.remove('on');
        }, 5000);
      }
      if (type === 'start') {
        const pg = $('#pg');
        pg.classList.remove('pulse');
        void pg.offsetWidth;
        pg.classList.add('pulse');
      }
    }
    whenFontsReady(() => {
      size();
      draw();
    });
    return {
      init() {
        size();
        draw();
        if (!RM) requestAnimationFrame(loop);
      },
      resize() {
        size();
        draw();
      },
      tick,
      ms: 90,
      fx,
    };
  })();
  DEPTH.init();
  if (!RM)
    setInterval(() => {
      if (!document.hidden) DEPTH.tick();
    }, DEPTH.ms);
  addEventListener('resize', DEPTH.resize);

  /* =====================================================================
   Demo loop: type an example, run it (pulse + receipt), show the answer
   with its chart, erase, pause on an empty box, next example.
   Any click, focus or "/" in the playground hands it to the visitor.
   Hovering pauses the countdown. Reduced motion: no loop.
   ===================================================================== */
  const AUTO = (() => {
    const HOLD = 7000,
      GAP = 1400,
      PH = $('#q').placeholder,
      PH_TURN = 'Your turn: type any question';
    const inp = $('#q'),
      prog = $('#prog'),
      hint = $('#hint'),
      pg = $('#pg');
    const touch = matchMedia('(pointer:coarse)').matches;
    let on = false,
      i = 0,
      held = 0,
      phase = 'idle',
      paused = false,
      vis = true;
    function setHint(s) {
      hint.innerHTML =
        s === 'demo'
          ? touch
            ? 'Tap to type your own'
            : '<kbd>/</kbd> type your own'
          : s === 'focus'
            ? '<kbd>↵</kbd> to run'
            : touch
              ? ''
              : '<kbd>/</kbd> to ask';
    }
    function next() {
      if (!on) return;
      phase = 'type';
      held = 0;
      t1 = 'answer';
      ask(ORDER[i++ % ORDER.length]);
    }
    function erase() {
      phase = 'erase';
      const my = ++typing;
      (function e() {
        if (!on || my !== typing) return;
        inp.value = inp.value.slice(0, -2);
        if (inp.value) return setTimeout(e, 10);
        phase = 'gap';
        inp.placeholder = PH_TURN;
        hint.classList.add('lit');
        setTimeout(() => {
          if (!on || my !== typing) return;
          inp.placeholder = PH;
          hint.classList.remove('lit');
          next();
        }, GAP);
      })();
    }
    setInterval(() => {
      if (!on) return;
      if (phase === 'hold' && !paused && vis && !document.hidden) {
        held += 50;
        if (held >= HOLD) erase();
      }
      prog.style.transform = `scaleX(${phase === 'hold' ? Math.min(1, held / HOLD) : phase === 'type' ? 0 : 1})`;
    }, 50);
    function start() {
      if (RM) return;
      on = true;
      setHint('demo');
      prog.classList.add('on');
      next();
    }
    function stop() {
      if (!on) return;
      on = false;
      typing++;
      phase = 'idle';
      prog.classList.remove('on');
      inp.placeholder = PH;
      hint.classList.remove('lit');
      setHint(document.activeElement === inp ? 'focus' : 'idle');
    }
    function take() {
      stop();
      inp.focus();
      inp.select();
    }
    /* capture, so a click on a tab or Keep watching stops the loop before it acts */
    pg.addEventListener('click', stop, true);
    pg.addEventListener('focusin', stop);
    pg.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') paused = true;
    });
    pg.addEventListener('pointerleave', () => (paused = false));
    hint.onclick = take;
    inp.addEventListener('focus', () => {
      inp.select();
      setHint('focus');
    });
    inp.addEventListener('blur', () => setHint(on ? 'demo' : 'idle'));
    addEventListener('keydown', (e) => {
      if (
        e.key === '/' &&
        document.activeElement !== inp &&
        !/INPUT|TEXTAREA/.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        take();
      }
    });
    observeIntersection((es) => (vis = es[0].isIntersecting)).observe(pg);
    setHint(RM ? 'idle' : 'demo');
    return {
      start,
      stop,
      ran() {
        if (on) {
          phase = 'hold';
          held = 0;
        }
      },
    };
  })();

  render('support');
  if (RM) ask('support');
  else setTimeout(AUTO.start, 600);

  return {
    $,
    RM,
    Q,
    ORDER,
    AUTO,
    hl,
    getSubmit: () => submit,
    setSubmit: (fn) => {
      submit = fn;
    },
  };
}
