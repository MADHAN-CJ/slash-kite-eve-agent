'use client';

import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { startKiteBloom } from '@/lib/v2/kite-bloom';
import { exampleHtml, nameNextQuestion, playExample, runPreview } from '@/lib/v2/kite-example';
import { fmtCountdown, type KiteMode, LOGIN_TIMEOUT_S } from '@/lib/v2/kite-login';
import { Mark } from './brand';
import { useFocusTrap } from './use-focus-trap';

/**
 * The Connect Kite page (markets-hero ux/flows/connect-kite, white redesign): what you do on the left, an
 * example of it on the right, a waiting question along the bottom. Same DOM and class names as the
 * prototype, so `styles/v2/kite.css` applies unchanged. It covers the chat, and on a phone it replaces
 * it: the stylesheet hides every other child of <body>, so it is rendered as one. The login itself
 * lives in the hook that owns `mode`.
 */

const FAQ: readonly [string, string][] = [
  ['Does /markets get my password?', "No. You log in on Kite's own page, kite.zerodha.com. Your password is typed only there."],
  ['Can /markets place orders?', "No. It can't place, change or cancel orders, and it can't move money. Nothing in your account changes."],
  ['What does /markets read?', 'Prices, candles and option chains, plus your holdings and positions, so answers can use them.'],
  ['Will I be charged?', 'No. Connecting Kite is free.'],
  ['Why log in again every day?', 'Zerodha ends every session at 6:00 AM. Log in again any time from your profile.'],
  ['Can I disconnect?', 'Yes, any time, from your profile. Your access ends straight away.'],
];
const RING_C = 2 * Math.PI * 40;
const DONE_CLOSE_MS = 2600;
/** The connected tick's small burst: angle, colour, delay. */
const SPARKS = ['#2F6BE5', '#E5642A', '#C0399B', '#14693A', '#2F6BE5', '#E5642A', '#C0399B', '#14693A', '#2F6BE5', '#E5642A'].map((c, i) => ({ '--a': `${i * 36}deg`, '--c': c, '--d': `${(i % 3) * 40}ms` }) as React.CSSProperties);

/** A 24-box line icon. */
function Ico({ w = 1.8, size, cls, children }: { readonly w?: number; readonly size?: number; readonly cls?: string; readonly children: ReactNode }) {
  return (
    <svg className={cls} fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={w} viewBox="0 0 24 24" width={size}>
      {children}
    </svg>
  );
}
const KiteLogo = () => (
  <svg aria-hidden="true" viewBox="0 0 90 60">
    <polygon fill="#f6461a" points="30 0 0 30 30 60 60 30 90 0 30 0" />
    <polygon fill="#db342c" points="30 60 60 30 90 60 30 60" />
  </svg>
);
const Lock = () => (
  <svg fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" viewBox="0 0 24 24">
    <rect height="10" rx="2" width="14" x="5" y="11" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
const Shield = () => (
  <Ico>
    <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Ico>
);
const Eye = () => (
  <Ico>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Ico>
);
const Clock = () => (
  <Ico>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Ico>
);
const Tag = () => (
  <Ico>
    <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
    <circle cx="7.5" cy="7.5" r="1.2" />
  </Ico>
);
const Chev = () => (
  <svg fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M6 9l6 6 6-6" />
  </svg>
);
const Out = () => (
  <svg className="i" fill="none" height="16" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="16">
    <path d="M7 17L17 7M9 7h8v8" />
  </svg>
);
const Bubble = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16">
    <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" />
  </svg>
);
const SmallClock = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5v3.2l2 1.3" />
  </svg>
);

function Rows({ items }: { readonly items: readonly (readonly [ReactNode, string])[] }) {
  return (
    <ul className="c4st">
      {items.map(([icon, text]) => (
        <li key={text}>
          <i className="c4ri">{icon}</i>
          {text}
        </li>
      ))}
    </ul>
  );
}

/** The right side. Fixed example markup, played by `kite-example.js`. */
function Example({ mode, faqIndex, refused, question }: { readonly mode: KiteMode; readonly faqIndex: number; readonly refused: boolean; readonly question: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.innerHTML = exampleHtml(mode, faqIndex, refused);
    nameNextQuestion(el, question);
    playExample(el);
    const stop = mode === 'connect' || mode === 'wait' ? runPreview(el, mode === 'wait') : undefined;
    return () => {
      stop?.();
      el.replaceChildren();
    };
  }, [mode, faqIndex, refused, question]);
  // The example repeats, in pictures, what the left side says in words.
  return <div aria-hidden={mode === 'connect' ? undefined : true} className="c4a" id="ka" ref={root} />;
}

/** Phone: the question is a chip next to Skip; tapping it shows the question and what happens to it. */
function QuestionChip({ question, context, mode }: { readonly question: string; readonly context: string; readonly mode: KiteMode }) {
  const chip = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const place = () => {
      const el = chip.current;
      const host = el?.closest('.kd');
      if (!el || !host) return;
      const skip = host.querySelector('#kskip');
      const h = host.getBoundingClientRect();
      const s = skip?.getBoundingClientRect();
      el.style.top = s?.width ? `${s.top - h.top}px` : '23px';
      el.style.right = s?.width ? `${h.right - s.left + 8}px` : '32px';
    };
    place();
    const frame = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
    };
  }, [mode]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (e.target instanceof Node && !pop.current?.contains(e.target) && !chip.current?.contains(e.target)) setOpen(false);
    };
    // Escape closes this first, not the whole page.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('click', away);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('click', away);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  return (
    <>
      <button aria-controls="qpop" aria-expanded={open} className="qchip" id="qchip" onClick={() => setOpen((v) => !v)} ref={chip} type="button">
        <Bubble />
        <span>Question</span>
      </button>
      <div aria-label="Your question" className="qpop" hidden={!open} id="qpop" ref={pop} role="dialog">
        <b className="qph">
          <Bubble />
          Your question
        </b>
        <span className="qpt">{question}</span>
        <span className="qpc">{context}</span>
      </div>
    </>
  );
}

const BAD = {
  blocked: {
    icon: <Ico><rect height="14" rx="3" width="18" x="3" y="5" /><path d="M3 9h18M8 17l8-6" /></Ico>,
    title: 'Kite’s window was blocked',
    detail: 'Your browser stopped the Kite window from opening.',
    steps: ['Click the blocked icon in your address bar.', 'Choose “Always allow”, then try again.'],
  },
  timeout: {
    icon: <Clock />,
    title: 'Kite login timed out',
    detail: 'The login window expired before you finished.',
    steps: ['Click Try again to open a new Kite window.', 'Log in within 5 minutes.'],
  },
  fail: {
    icon: <Ico><rect height="14" rx="3" width="18" x="3" y="5" /><path d="M9.5 11l5 5M14.5 11l-5 5" /></Ico>,
    title: 'Kite’s window closed',
    detail: 'The Kite window closed before the login was finished.',
    steps: ['Click Try again to open Kite’s window.', 'Finish the login there before closing it.'],
  },
} as const;

export function KiteDialog({
  open,
  mode,
  reason,
  secondsLeft,
  pendingQuestion,
  delayedData = false,
  onStart,
  onFaq,
  onBack,
  onCancel,
  onReportBlocked,
  onNotNow,
  onClose,
  onDone,
  onHelp,
}: {
  readonly open: boolean;
  readonly mode: KiteMode;
  /** What Kite or our server said when the login failed, if it was not just a closed window. */
  readonly reason?: string;
  readonly secondsLeft: number;
  readonly pendingQuestion: string;
  /** True when the chat can answer from delayed prices without Kite; only then does "Not now" promise them. */
  readonly delayedData?: boolean;
  readonly onStart: () => void;
  readonly onFaq: () => void;
  readonly onBack: () => void;
  readonly onCancel: () => void;
  readonly onReportBlocked: () => void;
  readonly onNotNow: () => void;
  readonly onClose: () => void;
  /** The connected screen has shown for its 2.6 s. */
  readonly onDone: () => void;
  readonly onHelp?: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const kd = useRef<HTMLDivElement>(null);
  const [faqIndex, setFaqIndex] = useState(0);
  const has = Boolean(pendingQuestion);

  // Connected: the page stays a moment, then hands over to the chat.
  // The timer depends on `mode` alone: `onDone` is a new function on every parent render, and
  // restarting the timer for it kept the page open for as long as the parent kept re-rendering
  // (the account panel's 1 s clock, a chat still answering). The ref always holds the latest one.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    if (mode !== 'done') return;
    const t = window.setTimeout(() => onDoneRef.current(), DONE_CLOSE_MS);
    return () => window.clearTimeout(t);
  }, [mode]);

  const bloom = useCallback((cv: HTMLCanvasElement | null) => (cv ? startKiteBloom(cv) : undefined), []);
  // Focus moves to the page itself, not to a button: no ring on a button nobody tabbed to.
  useFocusTrap(kd, open && mounted, '.c4focus');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode !== 'done') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, mode, onClose]);

  if (!mounted) return null;

  const go = (
    <>
      <div className="c4btns">
        <button className="c4safe c4cn c4nn" id="klater2" onClick={onNotNow} type="button">
          Not now
        </button>
        <button className="c4go" id="kgo" onClick={onStart} type="button">
          <span>
            Log in with Kite <Out />
          </span>
        </button>
      </div>
      <div className="c4note">
        <Lock />
        Opens kite.zerodha.com in a new window
      </div>
      <button className="c4lnk c4later" id="klater" onClick={onNotNow} type="button">
        {delayedData ? 'Not now, continue with 15-min delayed data' : 'Not now'}
      </button>
    </>
  );

  const left = () => {
    if (mode === 'connect') {
      return (
        <>
          <div className="c4top">
            <div className="c4pair">
              <span>
                <Mark />
              </span>
              <em className="c4cn2">
                <Ico w={2}>
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                </Ico>
              </em>
              <span>
                <KiteLogo />
              </span>
            </div>
            <span className="c4badge">
              <Ico size={13} w={3}>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </Ico>
              Official Kite partner
            </span>
          </div>
          <h2>Connect Kite</h2>
          <p>Connect your Kite so we can access its real-time market data.</p>
          <div className="c4sum">
            <div>
              <i className="c4ri"><Eye /></i>Access<b>Read-only</b>
            </div>
            <div>
              <i className="c4ri"><Clock /></i>Lasts<b>until 6:00 AM</b>
            </div>
            <div>
              <i className="c4ri"><Tag /></i>Cost<b>Free</b>
            </div>
          </div>
          <div className="c4act">
            <button className="c4safe" id="ksafe" onClick={onFaq} type="button">
              <Shield />
              <span>Is it safe to connect?</span>
              <Ico cls="c4arr" w={2}>
                <path d="M9 6l6 6-6 6" />
              </Ico>
            </button>
            {go}
          </div>
        </>
      );
    }
    if (mode === 'faq') {
      return (
        <>
          <button className="c4back" id="kbk" onClick={onBack} type="button">
            <Ico size={14} w={2.2}>
              <path d="M15 6l-6 6 6 6" />
            </Ico>
            Back
          </button>
          <h2>Is it safe to connect?</h2>
          <FaqList index={faqIndex} onPick={setFaqIndex} />
          <div className="c4act">
            <button className="c4safe c4bk2" id="kbk2" onClick={onBack} type="button">
              <Ico cls="c4arr" w={2}>
                <path d="M15 6l-6 6 6 6" />
              </Ico>
              <span>Back</span>
            </button>
            {go}
          </div>
        </>
      );
    }
    if (mode === 'wait') {
      return (
        <>
          <h2 className="is-sm">Log in on Kite’s page</h2>
          <div className="c4tm">
            <div className="c4mini">
              <svg viewBox="0 0 92 92">
                <circle className="bgc" cx="46" cy="46" r="40" />
                <circle className="fgc" cx="46" cy="46" id="bgr" r="40" strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - secondsLeft / LOGIN_TIMEOUT_S)} />
              </svg>
            </div>
            <span>
              <i id="wct">{fmtCountdown(secondsLeft)}</i> left
            </span>
          </div>
          <Rows
            items={[
              [<Ico key="w"><rect height="14" rx="3" width="18" x="3" y="5" /><path d="M3 9h18" /></Ico>, 'Kite’s window is open'],
              [<Ico key="l"><rect height="10" rx="3" width="18" x="3" y="11" /><path d="M7 11V8a5 5 0 0 1 10 0v3" /></Ico>, 'Enter your Kite ID and password there, not here'],
              [<Ico key="r"><path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4" /></Ico>, 'This screen updates by itself'],
            ]}
          />
          <div className="c4act">
            <div className="c4qk">
              <button className="c4lnk" id="kc" onClick={onCancel} type="button">
                Cancel
              </button>
              <button className="c4lnk" id="kre" onClick={onReportBlocked} type="button">
                Window didn’t open?
              </button>
            </div>
          </div>
        </>
      );
    }
    if (mode === 'done') {
      return (
        <>
          <i className="c4bi2 c4win">
            <Ico w={2.4}>
              <path className="c4tk" d="M5.5 12.8l4.2 4.2L18.5 8" pathLength={1} />
            </Ico>
            <u>
              {SPARKS.map((s, i) => (
                <b key={i} style={s} />
              ))}
            </u>
          </i>
          <h2 className="is-sm" role="status">Kite connected</h2>
          <Rows
            items={[
              [<Eye key="e" />, 'Read-only access'],
              [<Clock key="c" />, 'Real-time data until 6:00 AM'],
              [<Ico key="q"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12z" /></Ico>, has ? 'Running your question now' : 'Opening chat'],
            ]}
          />
        </>
      );
    }
    const b = BAD[mode];
    const refused = mode === 'fail' && reason;
    return (
      <>
        <i className="c4bi2">{b.icon}</i>
        <h2 className="is-sm">{refused ? 'Kite login didn’t finish' : b.title}</h2>
        <p>{refused ? reason : b.detail}</p>
        <ol className="c4how">
          {b.steps.map((t, i) => (
            <li key={t}>
              <i>{i + 1}</i>
              {t}
            </li>
          ))}
        </ol>
        <div className="c4lk" role="status">
          <i>
            <Shield />
          </i>
          <div>
            <b>Nothing was shared</b>
            <span>Your Kite account is as it was.</span>
          </div>
        </div>
        <div className="c4act">
          <button className="c4go" id="kgo" onClick={onStart} type="button">
            <span>Try again</span>
          </button>
          <div className="c4two">
            <button className="c4safe c4cn" id="kc" onClick={onNotNow} type="button">
              Not now
            </button>
            <button className="c4safe c4cn" id="khelp" onClick={onHelp} type="button">
              Trouble logging in?
            </button>
          </div>
        </div>
      </>
    );
  };

  return createPortal(
    <div aria-label="Connect Kite" aria-modal="true" className={open ? 'kdlg is-on' : 'kdlg'} id="kv" role="dialog">
      {open ? (
        <div className={has ? 'kd has-q' : 'kd'} id="kd" ref={kd}>
          <span className="c4focus" tabIndex={-1} />
          <div aria-hidden="true" className="c4chips" id="kchips">
            <canvas className="c4bg" data-tone={mode === 'done' ? 'ok' : ''} ref={bloom} />
          </div>
          <img alt="/markets" className="c4logo" height="23" src="/v2/img/logo.svg" />
          {has ? <QuestionChip context={mode === 'done' ? 'Kite is connected, so we are asking the AI this now.' : 'Once Kite is connected, we ask the AI this for you.'} mode={mode} question={pendingQuestion} /> : null}
          <button className="c4skip" hidden={mode === 'done'} id="kskip" onClick={onClose} type="button">
            Skip
          </button>
          <div className="c4s" id="ks">
            {left()}
          </div>
          <Example faqIndex={faqIndex} key={`${mode}:${faqIndex}`} mode={mode} question={pendingQuestion} refused={Boolean(reason)} />
          <div className="qdock" id="qdock">
            {has ? (
              <>
                <span className="qi2">
                  <Bubble />
                </span>
                <b className="ql">Your question</b>
                <span className="qt">{pendingQuestion}</span>
                <span className="qst">
                  <SmallClock />
                  <em style={{ fontStyle: 'normal' }}>{mode === 'done' ? 'running now' : 'runs after Kite'}</em>
                </span>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

/** The safety questions; on a phone the list fades at its foot while there is more to scroll to. */
function FaqList({ index, onPick }: { readonly index: number; readonly onPick: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const edge = useCallback(() => {
    const el = box.current;
    el?.classList.toggle('is-end', el.scrollTop + el.clientHeight >= el.scrollHeight - 4);
  }, []);
  useEffect(() => {
    edge();
    window.addEventListener('resize', edge);
    return () => window.removeEventListener('resize', edge);
  }, [edge, index]);
  return (
    <div className="c4faq" onScroll={edge} ref={box}>
      {FAQ.map(([q, a], i) => (
        <div className={i === index ? 'c4q is-on' : 'c4q'} key={q}>
          <button aria-expanded={i === index} onClick={() => onPick(i)} type="button">
            {q}
            <Chev />
          </button>
          {i === index ? <p>{a}</p> : null}
        </div>
      ))}
    </div>
  );
}
