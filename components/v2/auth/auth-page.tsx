'use client';

import { useEffect, useRef } from 'react';
import { isLoggedIn } from '@/lib/client/settings';
import { mountAuthPage, type AuthStep } from '@/lib/v2/auth/page';
import { safeReturnTo, SIGN_IN, SIGN_UP } from '@/lib/v2/auth/routes';
import { pageScope, type PageScope } from '@/lib/v2/auth/scope';
import { labAuth, liveAuth } from '@/lib/v2/auth/session';

/** What the lab's returning-question state asks (the prototype's own sample). */
const SAMPLE_QUESTION = 'Show every day RELIANCE closed above its 20-day high this year';
const MAX_QUESTION = 1000;

/** Runs `mount` once per real mount. The 0 ms wait drops React Strict Mode's extra first pass. */
function useMounted(mount: (host: HTMLElement, scope: PageScope) => void) {
  const host = useRef<HTMLElement>(null);
  const latest = useRef(mount);
  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const scope = pageScope();
    scope.setTimeout(() => latest.current(root, scope), 0);
    return () => {
      scope.dispose();
      root.replaceChildren();
    };
  }, []);
  return host;
}

function queue(key: string, question: string) {
  try {
    if (question) sessionStorage.setItem(key, question);
    else sessionStorage.removeItem(key);
  } catch {}
}

/** `/login` and `/register`. */
export function AuthPage({ mode }: { readonly mode: 'signin' | 'signup' }) {
  const host = useMounted((root, scope) => {
    const params = new URLSearchParams(window.location.search);
    const next = safeReturnTo(params.get('returnTo')) ?? '/chat';
    // The <head> boot script already redirected a signed-in visitor before first paint; this is the
    // fallback if it was blocked. `replace` throughout: Back must not return to a used sign-in page.
    if (isLoggedIn()) {
      window.location.replace(next);
      return;
    }
    const qs = params.size ? `?${params}` : '';
    mountAuthPage(root, {
      scope,
      auth: liveAuth,
      signin: mode === 'signin',
      question: (params.get('q') ?? '').trim().slice(0, MAX_QUESTION),
      attemptKey: 'slash-home:signup-attempt',
      links: { signin: SIGN_IN + qs, signup: SIGN_UP + qs, terms: '/terms', privacy: '/privacy' },
      onDone({ question }) {
        if (question) queue('slash-home:queued-question', question);
        window.location.replace(next);
      },
    });
  });
  return <main className="page" id="page" ref={host} />;
}

/** `/lab/signup?s=<state>`: one state of the design, with the prototype's demo codes. */
export function AuthLab({ state }: { readonly state: string }) {
  const host = useMounted((root, scope) => {
    const params = new URLSearchParams(window.location.search);
    const step = state as AuthStep;
    const html = document.documentElement;
    const link = (mode: 'signin' | 'signup') => `/lab/signup?s=email${mode === 'signin' ? '&mode=signin' : ''}`;
    html.dataset.state = step;
    mountAuthPage(root, {
      scope,
      auth: labAuth(step === 'resent' ? 2 : ['code', 'wrong', 'returning', 'expired', 'resume'].includes(step) ? 1 : 0),
      signin: params.get('mode') === 'signin' || ['returning', 'existing-account', 'returning-question'].includes(step),
      question: params.get('q') ?? (step === 'returning-question' ? SAMPLE_QUESTION : ''),
      attemptKey: 'slash-home-lab:signup-attempt',
      links: { signin: link('signin'), signup: link('signup'), terms: '/terms', privacy: '/privacy' },
      preview: {
        step,
        email:
          step === 'email'
            ? ''
            : step === 'invalid-email'
              ? 'you@'
              : ['existing-account', 'returning-question'].includes(step)
                ? 'returning@example.com'
                : 'you@example.com',
      },
      onStep: (next) => {
        html.dataset.state = next;
      },
      onDone({ signin, question }) {
        queue('slash-home-lab:queued-question', question);
        window.location.assign(
          signin ? `/lab/ask?s=${question ? 'draft' : 'empty'}` : `/lab/tour?s=${question ? 'q' : 'new'}`,
        );
      },
    });
  });
  return <main className="page" id="page" ref={host} />;
}
