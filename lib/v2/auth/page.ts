/**
 * The sign-in and sign-up page: form on the left, what you get on the right.
 * Ported from markets-hero ux/flows/signup/flow.js (same DOM, class names, wording and motion), with the
 * demo codes replaced by an `AuthApi`. Left out: the prototype's review drawer, its developer code note,
 * and the made-up quote beside a carried question (user decision 2026-12-23).
 */
import { exampleHTML, playExample } from './ask-card.js';
import { startBloom } from './bloom.js';
import { startChips } from './chips.js';
import { mailLink, mailProvider } from './mail.js';
import { startPixFill } from './pixfill.js';
import { startRain } from './rain.js';
import type { PageScope } from './scope';
import type { AuthApi } from './session';

const EMAIL_STEPS = ['email', 'invalid-email', 'sending', 'send-failed'] as const;
const CODE_STEPS = ['code', 'wrong', 'returning', 'expired', 'resent', 'resume'] as const;
const DONE_STEPS = ['done', 'existing-account', 'returning-question'] as const;
export type AuthStep = (typeof EMAIL_STEPS)[number] | (typeof CODE_STEPS)[number] | (typeof DONE_STEPS)[number];
const isIn = (steps: readonly string[], step: string) => steps.includes(step);

const WRONG = 'That code didn’t match. Check the newest email, or resend.';
const SEND_FAILED = 'We couldn’t send a code. Try again with the same email.';
const CODE_LIFETIME = 600_000;
const RESEND_DELAY = 30_000;

interface Attempt {
  email: string;
  pendingQ: string;
  signin: boolean;
  sentAt: number;
}

export interface AuthPageOptions {
  scope: PageScope;
  auth: AuthApi;
  signin: boolean;
  /** A question carried over with `?q=`. */
  question: string;
  /** sessionStorage key: a refresh in the middle of an attempt comes back to the code step. */
  attemptKey: string;
  links: { signin: string; signup: string; terms: string; privacy: string };
  /** Lab only: open one state directly, with a made-up attempt behind it. */
  preview?: { step: AuthStep; email: string };
  onStep?(step: AuthStep): void;
  /** Signed in: called once the page has faded out. */
  onDone(result: { signin: boolean; question: string }): void;
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** A short side-to-side shake for an error; skipped when the visitor asks for less motion. */
function shake(el: Element | null) {
  if (!el || reduced()) return;
  el.animate(
    [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 420, easing: 'cubic-bezier(.36,.07,.19,.97)' },
  );
}

const ICQ = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>';
const ICC = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3.2l2 1.3"/></svg>';
const TICK = '<svg class="tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M14 25l7 7 13-15"/></svg>';
const LOGO = '<img class="logo" src="/v2/img/logo.svg" alt="/markets" width="122" height="23">';
const SPINNER = '<i class="spinner" aria-hidden="true"></i>';

export function mountAuthPage(page: HTMLElement, options: AuthPageOptions) {
  const { scope, auth, links, attemptKey, preview } = options;
  let step: AuthStep = preview?.step ?? 'email';
  let signin = options.signin;
  let question = options.question;
  let email = preview?.email ?? '';
  let attempt: Attempt | null = null;
  let keep = false; // only a real send is stored for refresh; lab previews are not
  let busy = false;
  let requestError = '';
  let request = 0; // a newer request, or leaving the step, makes an older answer irrelevant
  let clock = 0;

  const $ = <T extends Element = HTMLElement>(selector: string) => page.querySelector<T>(selector);
  const store = (value: Attempt | null) => {
    try {
      if (value) sessionStorage.setItem(attemptKey, JSON.stringify(value));
      else sessionStorage.removeItem(attemptKey);
    } catch {}
  };
  const note = (next: AuthStep) => {
    step = next;
    options.onStep?.(next);
  };
  const setStep = (next: AuthStep) => {
    note(next);
    render();
  };

  /* ---------- email step ---------- */
  function emailHTML() {
    const sending = step === 'sending', invalid = step === 'invalid-email', failed = step === 'send-failed';
    return `<h1>${signin ? 'Sign in' : 'Sign up'}</h1>
    <p class="sub">${signin ? 'We’ll email you a code. No password.' : 'Free. We’ll email you a code, no password.'}</p>
    <input class="fld" id="em" type="email" aria-label="Email address" placeholder="you@example.com" autocomplete="email" value="${esc(email)}"${sending ? ' readonly' : ''}${invalid ? ' aria-invalid="true" aria-describedby="email-error"' : ''}>
    <div id="email-error" class="err-line" role="alert"${invalid ? '' : ' hidden'}>That doesn’t look like an email. Try you@example.com.</div>
    ${failed ? `<div class="err-line" role="alert">${esc(requestError || SEND_FAILED)}</div>` : ''}
    <button class="btn" id="send" type="button"${sending ? ' aria-busy="true"' : ''}>${sending ? `${SPINNER}Sending code…` : failed ? 'Try again' : 'Send code'}</button>
    <p class="fineprint">/markets only reads. It never places orders.<br>By continuing you agree to the <a href="${esc(links.terms)}">Terms</a> and <a href="${esc(links.privacy)}">Privacy&nbsp;Policy</a>.</p>`;
  }
  function bindEmail() {
    const em = $<HTMLInputElement>('#em')!, send = $<HTMLButtonElement>('#send')!, err = $('#email-error')!;
    const sending = step === 'sending';
    const editable = () => {
      send.disabled = sending || !em.value.trim();
    };
    editable();
    em.oninput = () => {
      editable();
      err.hidden = true;
      em.removeAttribute('aria-invalid');
      em.removeAttribute('aria-describedby');
      if (step === 'invalid-email') note('email');
    };
    em.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) send.click();
    };
    send.onclick = () => {
      email = em.value.trim();
      if (!em.validity.valid || !email.split('@').at(-1)?.includes('.')) {
        // Update in place: no re-render, so nothing flickers.
        note('invalid-email');
        em.setAttribute('aria-invalid', 'true');
        em.setAttribute('aria-describedby', 'email-error');
        err.hidden = false;
        shake(em);
        em.focus();
        return;
      }
      keep = true;
      void sendCode(false);
    };
    if (!sending) scope.setTimeout(() => em.focus(), 60);
  }

  async function sendCode(resend: boolean) {
    if (busy) return;
    busy = true;
    requestError = '';
    const previous = step, version = ++request;
    if (resend) {
      const button = $<HTMLButtonElement>('#rs')!;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    } else setStep('sending');
    const result = await auth.send(email);
    if (version !== request || scope.signal.aborted) return;
    busy = false;
    if (!result.ok) {
      requestError = result.error || SEND_FAILED;
      setStep(resend ? previous : 'send-failed');
      return;
    }
    // The server knows which it is, whichever page the visitor started from.
    const known = !resend && !signin && result.existingAccount;
    signin = result.existingAccount;
    attempt = { email, pendingQ: question, signin, sentAt: Date.now() };
    if (keep) store(attempt);
    setStep(resend ? 'resent' : known ? 'returning' : 'code');
  }

  /* ---------- code step ---------- */
  function codeHTML() {
    const expired = step === 'expired';
    const hint = step === 'resent' ? 'A new code was sent. Use the latest email.' : '';
    const mail = expired ? null : mailLink(email), prov = mailProvider(email);
    const inbox = expired ? '' : `<div class="in-wrap"><div class="in-img" style="--accent:${prov ? esc(prov.color) : 'var(--line)'}"><canvas class="in-bg" aria-hidden="true"></canvas><div class="inbox" role="group" aria-label="The email, as it shows in your inbox"${prov ? ` data-provider="${esc(prov.name)}"` : ''}><span class="av" aria-hidden="true"><img src="/v2/img/logomark.svg" alt="" width="11" height="20"></span><div class="in-t"><div class="in-r"><b>/markets</b><em>now</em></div><div class="in-s"><b>••••••</b> is your /markets code</div><div class="in-p">It works for 10 minutes. If you didn’t ask for it, ignore this email.</div></div></div></div><div class="in-body"><p class="in-cap">Check your ${prov ? `${esc(prov.name)} ` : ''}inbox for an email from /markets.</p>${mail ? `<a class="btn ghost" id="openmail" href="${esc(mail.href)}" target="_blank" rel="noopener noreferrer">${esc(mail.label)}</a>` : ''}</div></div>`;
    const boxes = Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" aria-label="Digit ${i + 1} of 6"${i === 0 ? ' autocomplete="one-time-code" aria-describedby="code-err"' : ' maxlength="1"'}${expired ? ' disabled' : ''}>`).join('');
    return `<h1>${expired ? 'Code expired' : signin ? 'Welcome back' : 'Check your email'}</h1>
    <p class="sub">We sent a 6-digit code to <span class="pill-mail em-b">${esc(email)}</span>.${step === 'resume' ? ' The last one still works.' : ''}</p>
    ${step === 'returning' ? '<p class="notice">You already have an account.</p>' : ''}
    ${hint ? `<p class="status" role="status">${hint}</p>` : ''}
    <div class="codes${step === 'wrong' ? ' bad' : ''}" id="codes" role="group" aria-label="6-digit code">${boxes}</div>
    <div class="err" id="code-err" role="alert">${esc(step === 'wrong' ? WRONG : expired ? '' : requestError)}</div>
    ${expired ? `<div class="err-line" role="alert">${esc(requestError || 'That code has expired. Send a new one to continue.')}</div><button class="btn" id="rs" type="button">Send a new code</button>` : `<button class="btn" id="vin" type="button" disabled>${signin ? 'Sign in' : 'Continue'}</button>`}
    <div class="links2">${expired ? '' : '<button class="link" id="rs" type="button" disabled>resend in 0:30</button>'}<button class="link" id="diff" type="button">use a different email</button></div>
    ${inbox}`;
  }
  function bindCode() {
    const sent = attempt!;
    const rs = $<HTMLButtonElement>('#rs')!;
    rs.onclick = () => void sendCode(true);
    $('#diff')!.onclick = () => {
      request++;
      busy = false;
      requestError = '';
      scope.clearInterval(clock);
      if (keep) store(null);
      setStep('email');
    };
    if (step === 'expired') return;
    const ins = [...page.querySelectorAll<HTMLInputElement>('.codes input')];
    const vin = $<HTMLButtonElement>('#vin')!, codes = $('#codes')!, errEl = $('#code-err')!;
    const base = step === 'wrong' ? 'code' : step;
    const val = () => ins.map((i) => i.value).join('');
    const lock = (on: boolean) => {
      busy = on;
      ins.forEach((i) => (i.readOnly = on));
      if (on) vin.setAttribute('aria-busy', 'true');
      else vin.removeAttribute('aria-busy');
      vin.disabled = on || val().length < 6;
      updateClock();
    };
    const changed = () => {
      if (step === 'wrong') note(base);
      codes.classList.remove('bad');
      errEl.textContent = '';
      vin.disabled = busy || val().length < 6;
      if (!vin.disabled) vin.click();
    };
    const fill = (digits: string) => {
      const d = digits.slice(0, 6);
      ins.forEach((box, j) => (box.value = d[j] || ''));
      ins[Math.min(d.length, 5)].focus();
      changed();
    };
    ins.forEach((inp, i) => {
      inp.oninput = () => {
        const d = inp.value.replace(/\D/g, '');
        if (i === 0 && d.length >= 6) return fill(d); // a phone's autofill drops the whole code into the first box
        inp.value = d.slice(-1);
        if (inp.value && ins[i + 1]) ins[i + 1].focus();
        changed();
      };
      inp.onfocus = () => inp.select(); // typing over a filled box replaces it
      inp.onkeydown = (e) => {
        if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus();
      };
      inp.onpaste = (e) => {
        const d = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
        e.preventDefault();
        if (d && !busy) fill(d);
      };
    });
    function updateClock() {
      const age = Date.now() - sent.sentAt;
      if (age >= CODE_LIFETIME && !busy) {
        requestError = '';
        setStep('expired');
        return false;
      }
      const left = Math.max(0, Math.ceil((RESEND_DELAY - age) / 1000));
      rs.disabled = busy || left > 0;
      rs.textContent = left ? `resend in 0:${String(left).padStart(2, '0')}` : 'resend code';
      return true;
    }
    vin.onclick = async () => {
      const code = val();
      if (busy || code.length < 6 || !updateClock()) return;
      const version = ++request;
      requestError = '';
      lock(true);
      const result = await auth.verify(email, code);
      if (version !== request || scope.signal.aborted) return;
      if (!result.ok) {
        const wrong = result.status === 401;
        if (wrong) ins.forEach((i) => (i.value = ''));
        lock(false);
        if ((step as AuthStep) === 'expired') return; // the 10 minutes ran out while the code was being checked
        if (wrong) {
          note('wrong');
          codes.classList.add('bad');
          ins[0].focus();
          shake(codes);
        }
        errEl.textContent = wrong ? WRONG : result.error;
        return;
      }
      busy = false;
      if (keep) store(null);
      const known = !signin && !result.isNewAccount;
      signin = !result.isNewAccount;
      setStep(signin && question ? 'returning-question' : known ? 'existing-account' : 'done');
    };
    if (updateClock()) {
      clock = scope.setInterval(updateClock, 1000);
      scope.setTimeout(() => ins[0].focus(), 60);
    }
  }

  /* ---------- signed in ---------- */
  function doneHTML() {
    const next = signin ? (question ? 'Your question is ready in chat.<br>You can edit it before sending.' : 'Taking you to your chats…') : 'Taking you to a quick tour…';
    return `${TICK}<h1 tabindex="-1">You’re in</h1><p class="sub okline">Signed in as <span class="pill-mail em-b">${esc(email)}</span><br>${next}</p><div class="go-bar" aria-hidden="true"><i></i></div>`;
  }
  function bindDone() {
    $('#form h1')?.focus();
    if (preview && !keep) return; // a lab preview holds on this screen
    // No button: after a beat it carries on to the tour (new account) or the chat. The form and chips
    // fade out first, so the next page's fade-in is one soft change.
    scope.setTimeout(() => {
      $('.grid')?.classList.add('leaving');
      scope.setTimeout(() => options.onDone({ signin, question }), 320);
    }, 2600);
  }

  /* ---------- a question carried from the homepage ---------- */
  /** Phone: a chip next to the top-right link; tap it for the question and what happens to it. */
  function questionChip() {
    page.querySelectorAll('#qchip,#qpop').forEach((e) => e.remove());
    const side = $('.side-form');
    if (!side || !question) return;
    side.insertAdjacentHTML('beforeend', `<button type="button" class="qchip" id="qchip" aria-expanded="false" aria-controls="qpop">${ICQ}<span>Question</span></button><div class="qpop" id="qpop" role="dialog" aria-label="Your question" hidden><b class="qph">${ICQ}Your question</b><span class="qpt">${esc(question)}</span><span class="qpc">${signin ? 'Once you are signed in, your question is ready in chat. You can edit it before sending.' : 'Once you finish signing up, you connect Kite, and then we ask the AI this.'}</span></div>`);
    const chip = $('#qchip')!, pop = $('#qpop')!, link = $('.toplink a');
    chip.style.right = `${link ? side.getBoundingClientRect().right - link.getBoundingClientRect().left + 8 : 20}px`;
    chip.onclick = (e) => {
      e.stopPropagation();
      pop.hidden = !pop.hidden;
      chip.setAttribute('aria-expanded', String(!pop.hidden));
    };
  }
  const closeQuestion = () => {
    const pop = $('#qpop');
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    $('#qchip')?.setAttribute('aria-expanded', 'false');
  };
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element && e.target.closest('#qpop'))) closeQuestion();
  }, { signal: scope.signal });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuestion();
  }, { signal: scope.signal });
  /** Desktop: a strip along the bottom, as in the tour. */
  const dockHTML = () =>
    `<div class="qdock" id="qdock"><span class="qi2">${ICQ}</span><b class="ql">Your question</b><span class="qt">${esc(question)}</span><span class="qst">${ICC}${signin ? 'ready in chat' : 'runs after Kite'}</span></div>`;

  /* ---------- page ---------- */
  const infoHTML = () =>
    `<canvas class="bg" aria-hidden="true"></canvas><h2>${signin ? 'Welcome back.' : 'Give your AI eyes on the market.'}</h2>${signin ? '' : exampleHTML()}`;

  function render() {
    scope.clearInterval(clock);
    const mode = signin ? 'signin' : 'signup';
    const inEmail = isIn(EMAIL_STEPS, step), inCode = isIn(CODE_STEPS, step), inDone = isIn(DONE_STEPS, step);
    page.dataset.mode = mode;
    const form = inEmail ? emailHTML() : inCode ? codeHTML() : doneHTML();
    const link = inEmail ? `<p class="toplink"><span>${signin ? 'New here?' : 'Already have an account?'}</span><a href="${esc(signin ? links.signup : links.signin)}">${signin ? 'Sign up' : 'Sign in'}</a></p>` : '';
    if ($('.grid')?.dataset.mode === mode) {
      // Later steps swap only the form and the top-right link, so the logo, the art and the frame stay put.
      $('.toplink')?.remove();
      if (link) $('.logo')!.insertAdjacentHTML('afterend', link);
      const box = $('#form')!;
      box.innerHTML = form;
      if (!reduced()) box.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    } else {
      page.innerHTML = `<div class="grid" data-mode="${mode}"><section class="side-form">${LOGO}${link}<div class="form" id="form">${form}</div></section><section class="side-info" id="info">${infoHTML()}</section></div>`;
      startBloom($<HTMLCanvasElement>('.side-info > .bg'));
      if (!signin) {
        $('.side-info')!.insertAdjacentHTML('afterbegin', '<canvas class="pxbg" aria-hidden="true"></canvas>');
        startPixFill($('.pxbg'));
      }
    }
    if (inEmail) bindEmail();
    else if (inCode) bindCode();
    else bindDone();
    startRain($('.in-bg'));
    const example = $('.ex');
    if (example && !example.dataset.on) {
      example.dataset.on = '1';
      playExample(example);
    }
    const grid = $('.grid')!;
    grid.classList.toggle('has-q', !!question);
    grid.querySelector('.qdock')?.remove();
    if (question) grid.insertAdjacentHTML('beforeend', dockHTML());
    questionChip();
    $('.side-form')!.classList.toggle('is-in', inDone);
    if (inDone) floatChips();
  }

  /** Signed in: the right panel becomes a faint field of floating chips, the tour's background. */
  function floatChips() {
    const info = $('#info')!;
    if (info.classList.contains('is-chips')) return;
    info.classList.add('is-chips');
    info.insertAdjacentHTML('beforeend', '<div class="in-chips" id="inchips" aria-hidden="true"></div>');
    info.style.background = '';
    const chips = startChips(info.querySelector('#inchips'), { rise: true });
    if (reduced()) return;
    scope.setTimeout(() => {
      const r = info.getBoundingClientRect();
      chips.ping(r.left + r.width / 2, r.top + r.height / 2, { max: 520, life: 2.2, a: 0.8 });
    }, 500);
  }

  /** A refresh during a real attempt comes back to the code step. */
  function resume() {
    let saved: Partial<Attempt> | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(attemptKey) ?? 'null') as Partial<Attempt> | null;
    } catch {}
    if (typeof saved?.email !== 'string' || typeof saved.sentAt !== 'number') return;
    email = saved.email;
    question = saved.pendingQ || question;
    signin = !!saved.signin;
    attempt = { email, pendingQ: question, signin, sentAt: saved.sentAt };
    keep = true;
    note(Date.now() - saved.sentAt >= CODE_LIFETIME ? 'expired' : 'resume');
  }

  if (isIn(CODE_STEPS, step)) attempt = { email, pendingQ: question, signin, sentAt: Date.now() - (step === 'expired' ? CODE_LIFETIME : 0) };
  else if (step === 'email') resume();
  render();
}
