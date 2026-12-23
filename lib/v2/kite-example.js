// kite-example.js: the right side of the Connect Kite page. A framed example per state (markets-hero
// ux/flows/connect-kite/flow.js), kept as the prototype's own markup. Every string here is fixed text:
// nothing the user typed may be put into it. Each example carries an "Example" tag; none of it is live data.
import { pageScope } from './auth/scope';

const KITE='<svg viewBox="0 0 90 60" aria-hidden="true"><polygon fill="#f6461a" points="30 0 0 30 30 60 60 30 90 0 30 0"/><polygon fill="#db342c" points="30 60 60 30 90 60 30 60"/></svg>';
const LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const CHK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const XS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const CUR='<svg class="c4cur" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L9.3 21z" fill="#fff" stroke="#12211A" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const STEPS=['Tap Connect','Log in on Kite','Back on /markets'];
const comp=(label,body,cls='')=>`<div class="c4br is-comp"><div class="c4bar"><span class="c4lb"><i></i>${label}</span><span class="ex-tag">Example</span></div><div class="c4pg c4pic bu${cls}">${body}</div></div>`;
const TICK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>';
const CROSS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const chip=(t,no)=>`<span class="bu-chip${no?' is-no':''}">${no?CROSS:TICK}${t}</span>`;
const status=(kind,title,sub)=>`<div class="bu-card bu-status is-${kind}"><i>${kind==='ok'?TICK:CROSS}</i><b>${title}</b><p>${sub}</p></div>`;
function stepsBar(st){return `<div class="c4pl${st?' is-static':''}" id="pvp">${STEPS.map((s,i)=>`<button type="button" class="${st&&st[i]?'is-'+st[i]:''}"><i>${st&&st[i]==='bad'?XS:i+1}</i>${s}</button>`).join('')}</div>`}

function previewHTML(st){return stepsBar(st)+`
    <div class="c4br" id="pv">
    <div class="c4bar"><div class="c4url" id="pvu">${LOCK}<span>slash.markets</span></div><span class="ex-tag">Example</span></div>
    <div class="c4pg">${CUR}
      <div class="c4fr pv1"><div class="pv-split"><div class="pv-l"><img src="/v2/img/logo.svg" alt="" height="13"><div class="pv-lc"><h6>Connect Kite</h6><p>Connect your Kite so we can access its real-time market data.</p>
        <div class="pv-rw"><span>Access</span><b>Read-only</b></div><div class="pv-rw"><span>Cost</span><b>Free</b></div>
        <span class="pv-btn" id="pvb1">Log in with Kite<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M8 7h9v9"/></svg></span></div></div>
        <div class="pv-r"><svg viewBox="-30 -22 82 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><polygon points="0,8 11,0 22,0 11,8 22,16 11,16" transform="translate(11 8) scale(1.3) translate(-11 -8)"/><polygon points="0,8 11,0 22,0 11,8 22,16 11,16" transform="translate(11 8) scale(2.4) translate(-11 -8)"/><polygon points="0,8 11,0 22,0 11,8 22,16 11,16" transform="translate(11 8) scale(3.5) translate(-11 -8)"/><polygon points="0,8 11,0 22,0 11,8 22,16 11,16" transform="translate(11 8) scale(4.6) translate(-11 -8)"/></svg></div></div></div>
      <div class="c4fr pv2"><div class="pv-login">${KITE}<b>Login to Kite</b>
        <div class="pv-f" id="pvf1"><small>User ID</small><span id="pvid"></span></div>
        <div class="pv-f" id="pvf2"><small>Password</small><span id="pvpw"></span></div>
        <span class="pv-kb" id="pvb2">Login</span>
        <span class="pv-sec">${LOCK}Typed only on Kite’s page</span></div></div>
      <div class="c4fr pv3"><div class="pv-col"><span class="pv-ok">${CHK.replace('<svg','<svg width="12" height="12"')}Kite connected</span>
        <div class="pv-ans"><div class="pv-ah"><b>Reliance</b><span class="m">1,412.49</span><em>▲ 0.32%</em><span class="pv-live"><i></i>Real-time</span></div>
          <div class="pv-ch"><svg id="pvln" viewBox="0 0 340 120" preserveAspectRatio="none">
            <rect class="band" x="0" y="82" width="340" height="16" rx="8"/><line class="dl" x1="0" y1="82" x2="340" y2="82"/><line class="dl" x1="0" y1="98" x2="340" y2="98"/>
            <path class="area" d="M0 90 L25 84 L45 92 L70 70 L95 76 L120 58 L140 64 L165 44 L190 50 L215 32 L240 38 L265 20 L295 26 L340 14 L340 120 L0 120Z"/>
            <polyline points="0,90 25,84 45,92 70,70 95,76 120,58 140,64 165,44 190,50 215,32 240,38 265,20 295,26 340,14"/></svg>
            <span class="pv-sup">Support 1,386 – 1,392</span></div></div></div></div>
    </div></div>`}

const PIC=[
  /* password: it is typed on Kite's page */ ()=>comp('Your password',`<div class="bu-card bu-login"><div class="bu-url">${LOCK}<span>kite.zerodha.com</span></div><small>Password</small><div class="bu-fld"><span>••••••••</span></div><p>${LOCK}Typed on Kite’s page only</p></div>`),
  /* orders: the buttons look real, a tap is refused with a plain message */ ()=>comp('Orders',`<div class="bu-ordw"><div class="bu-card bu-ticket"><div class="bu-h"><b>Place order</b><span class="m">NSE</span></div><div class="bu-tk"><span>Reliance</span><span class="m">1,412.49</span></div><div class="bu-btns2"><i class="by"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>Buy</i><i class="sl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>Sell</i></div></div>
    <div class="bu-deny">${LOCK}<div><b>/markets can’t place orders</b><span>You place orders in Kite. /markets only reads.</span></div></div>${CUR}</div>`,' is-ord'),
  /* reads: can and can't */ ()=>comp('What it reads',`<div class="bu-card bu-can"><small>Can read</small><div>${chip('Prices')}${chip('Candles')}${chip('Holdings')}${chip('Positions')}</div><small>Can’t do</small><div>${chip('Place orders',1)}${chip('Move money',1)}</div></div>`),
  /* charge */ ()=>comp('Cost',`<div class="bu-card bu-bill"><span class="m">Connecting Kite</span><b class="bu-amt">₹0</b><em class="bu-b">Free, no card needed</em></div>`),
  /* daily: session until 6 AM */ ()=>comp('Daily login',`<div class="bu-card bu-day"><div class="bu-h"><b>Your Kite session</b></div><div class="bu-trk"><i></i></div><div class="bu-ends"><span>Today</span><span>6:00 AM</span></div><p>Kite ends every login at 6:00 AM, so you log in once each trading day.</p></div>`),
  /* disconnect: the switch */ ()=>comp('Disconnect',`<div class="bu-card bu-conn"><div class="bu-cr"><i class="kt">${KITE}</i><div><b>Kite</b><span class="m s1">Connected · read-only</span><span class="m s2">Disconnected</span></div><div class="bu-tg"><i></i></div></div></div>`)];

/** The example for a state. `connect` and `wait` play the three-step preview. `refused`: Kite answered with an error, the window did not just close. */
export function exampleHtml(mode, faqIndex, refused) {
  if (mode === 'connect') return previewHTML();
  if (mode === 'faq') return PIC[faqIndex]();
  if (mode === 'wait') return previewHTML(['ok', 'on', 'todo']);
  if (mode === 'blocked') return stepsBar(['bad', 'todo', 'todo']) + comp('Pop-ups', `<div class="bu-card bu-appr is-pop"><div class="bu-h"><b>Allow pop-ups from slash.markets?</b></div>
    <div class="bu-rad is-pick"><i></i>Always allow</div><div class="bu-rad"><i></i>Keep blocking</div>
    <div class="bu-btns"><span class="g">Skip</span><span class="p">Continue</span></div></div>${CUR}`, ' is-pop');
  if (mode === 'timeout') return stepsBar(['ok', 'bad', 'todo']) + comp('Kite login', status('bad', 'Login timed out', 'Kite wasn’t finished within 5 minutes.'));
  if (mode === 'fail') return stepsBar(['ok', 'bad', 'todo']) + comp('Kite login', status('bad', refused ? 'Login not finished' : 'Kite window closed', 'Nothing was shared with /markets.'));
  return stepsBar(['ok', 'ok', 'ok']) + comp('Connected', '<div class="bu-card bu-next"><small>Kite</small><b>Connected</b><em class="bu-b">Real-time data on</em></div>');
}

/** Connected with a question waiting: name it. Set as text, never as markup. */
export function nameNextQuestion(root, question) {
  const card = root.querySelector('.bu-next');
  if (!card || !question) return;
  card.querySelector('small').textContent = 'Running next';
  card.querySelector('b').textContent = question;
}

/** Plays the examples' own motion, or holds them still with reduced motion. */
export function playExample(root) {
  root.querySelector('.bu')?.classList.add(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'is-still' : 'play');
}

/** Plays the browser example inside `root`; `hold` keeps it on the Kite login (the waiting screen). Returns its stop. */
export function runPreview(root, hold) {
  const scope = pageScope(), RMo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const fr = $$('#pv .c4fr'), pills = $$('#pvp button'), url = $('#pvu'), cur = $('#pv .c4cur');
  let ids = [];
  const at = (f, ms) => ids.push(scope.setTimeout(f, ms));
  const mv = (x, y) => { cur.style.left = x + '%'; cur.style.top = y + '%'; };
  const aim = (el, fx = .6, fy = .6) => { const p = $('#pv .c4pg').getBoundingClientRect(), r = el.getBoundingClientRect(); mv((r.left + r.width * fx - p.left) / p.width * 100, (r.top + r.height * fy - p.top) / p.height * 100); };
  const press = (el) => { el.classList.add('is-press'); cur.style.transform = 'scale(.85)'; scope.setTimeout(() => { el.classList.remove('is-press'); cur.style.transform = ''; }, 160); };
  const go = (k) => {
    ids.forEach(scope.clearTimeout); ids = [];
    fr.forEach((f, i) => f.classList.toggle('is-on', i === k));
    if (!hold) pills.forEach((p, i) => { p.classList.toggle('is-on', i === k); p.classList.toggle('is-ok', i < k); });
    url.classList.toggle('is-kite', k === 1); url.querySelector('span').textContent = k === 1 ? 'kite.zerodha.com' : 'slash.markets';
    $('#pvid').textContent = ''; $('#pvpw').textContent = ''; $('#pvln').classList.remove('is-draw');
    $$('#pv .pv-f').forEach((f) => f.classList.remove('is-hl'));
    if (k === 0) { mv(88, 92); if (RMo) return; at(() => aim($('#pvb1')), 500); at(() => press($('#pvb1')), 1500); at(() => go(1), 2100); }
    if (k === 1) {
      mv(90, 30);
      if (RMo) { $('#pvid').textContent = 'AB1234'; $('#pvpw').textContent = '••••••••'; return; }
      at(() => { aim($('#pvf1'), .8, .6); $('#pvf1').classList.add('is-hl'); }, 300);
      'AB1234'.split('').forEach((c, i) => at(() => { $('#pvid').textContent += c; }, 700 + i * 110));
      at(() => { $('#pvf1').classList.remove('is-hl'); $('#pvf2').classList.add('is-hl'); aim($('#pvf2'), .8, .6); }, 1500);
      for (let i = 0; i < 8; i++) at(() => { $('#pvpw').textContent += '•'; }, 1800 + i * 80);
      at(() => { $('#pvf2').classList.remove('is-hl'); aim($('#pvb2')); }, 2600); at(() => press($('#pvb2')), 3000); at(() => go(hold ? 1 : 2), 3500);
    }
    if (k === 2) { mv(86, 90); requestAnimationFrame(() => requestAnimationFrame(() => $('#pvln')?.classList.add('is-draw'))); if (RMo) return; at(() => go(0), 3800); }
  };
  if (!hold) pills.forEach((p, i) => { p.onclick = () => go(i); });
  go(hold ? 1 : 0);
  return () => scope.dispose();
}
