'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type BrokerStatus, consumeKiteReturn, disconnectBroker, getBrokerStatus, SessionExpiredError } from '@/lib/client/broker';
import { authHeaders, clearSession, getUser, isLoggedIn, logout, syncSignedInCookies } from '@/lib/client/settings';
import { deleteThread, getThread, listThreads, renameThread, type ThreadDetail, type ThreadSummary } from '@/lib/client/threads-api';
import { listWatches, mutateWatch, type WatchSummary } from '@/lib/client/watches';
import { toW8, type W8 } from '@/lib/v2/watcher-view';
import { applyTheme, savedTheme } from '@/lib/client/theme';
import { WatchersScreen } from './watchers-screen';
import { untilSix } from '@/lib/v2/kite-login';
import type { ShellAuth, ShellGate, ShellLimits, ShellSession } from './chat-shell';
import { Conversation } from './conversation';
import { KiteDialog } from './kite-dialog';
import { toast } from './toast';
import { fetchUsage, type Usage } from './usage-api';
import { useKiteConnect } from './use-kite-connect';
import { AccountPanel } from './account-panel';
import { accountKite, accountUsage } from '@/lib/v2/account';
import type { ShellExtras } from '@/components/v3/chat/chat-shell';
import { copyLater, transcript } from '@/lib/v3/share';
import { TradeDialog } from './trade-dialog';
import type { TradeContext } from '@/lib/v2/trade';
import { prefillFromParams } from '@/lib/client/kite-publisher';
import { type OnboardingState, type TourMarket, tourStarters } from '@/lib/v2/tour';
import { SIGN_IN, signInUrl } from '@/lib/v2/auth/routes';
import { Tour } from '@/components/v2/tour/tour';
import { TourHelp } from '@/components/v2/tour/tour-help';
import { TourQuestion } from '@/components/v2/tour/tour-demo';
import { useTourLaunch } from '@/components/v2/tour/use-tour-launch';

/**
 * The /chat page: the v2 chat app on real data — threads, the eve session,
 * the Zerodha connection and this month's credits. Kite is the only data
 * source (plan D14): until it is connected the box is gated and everything
 * — the banner, the box, the starters, the sidebar link — opens the one
 * Connect Kite dialog (plan V4 pick), which logs in through a pop-up.
 */

type View = { kind: 'draft'; n: number } | { kind: 'thread'; id: string } | { kind: 'watchers' };

const STRIP_MS = 6000;
/** The "Kite connected at …" note after a reconnect is a passing notice, not a fixture of the chat. */
const RECONNECT_NOTE_MS = 8000;
const WATCH_REFRESH_MS = 15_000;
const WATCH_STRIP_MS = 60_000;
const GATE_TEXT = 'Connect Kite to start asking. Read-only.';
const HOMEPAGE_QUESTION = 'slash-home:queued-question';

function readDraft(key: string) {
  try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
}

function saveDraft(key: string, value: string) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {}
}

function authOf(b: BrokerStatus | null): ShellAuth {
  if (!b) return 'kite';
  if (b.status === 'active') return 'kite';
  if (b.status === 'token_expired') return 'ended';
  return 'delayed';
}

export function ChatApp({ connectorUrl, newDesign }: { readonly connectorUrl: string; readonly newDesign?: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    syncSignedInCookies();
    if (!isLoggedIn()) {
      window.location.replace(signInUrl(window.location.pathname + window.location.search));
      return;
    }
    setReady(true);
  }, []);
  if (!ready) return null;
  return <LoggedInChat connectorUrl={connectorUrl} newDesign={newDesign} />;
}

function LoggedInChat({ connectorUrl, newDesign }: { readonly connectorUrl: string; readonly newDesign?: boolean }) {
  // The boot script set the saved theme before paint; sync the browser bar, and leave other pages dark.
  useEffect(() => {
    applyTheme(savedTheme());
    return () => applyTheme('dark');
  }, []);
  const loginReturn = useRef(window.location.pathname + window.location.search);
  const [view, setView] = useState<View>({ kind: 'draft', n: 0 });
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [broker, setBroker] = useState<BrokerStatus | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  /** V10: the carried-over summary shown above the next new chat's box. */
  const [carry, setCarry] = useState<string | null>(null);
  const [adopted, setAdopted] = useState<string | null>(null);
  // Bumped when a dropped stream hands a turn back to its thread, so the conversation remounts on the thread
  // even when its id and stream cursor have not changed yet.
  const [resumeNonce, setResumeNonce] = useState(0);
  /** Per-tab salt so two tabs opened at the same millisecond never share a draft key. */
  const [draftSalt] = useState(() => Math.random().toString(36).slice(2, 8));
  const [notice, setNotice] = useState<string | null>(null);
  const [paused, setPaused] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountNow, setAccountNow] = useState(() => Date.now());
  const [signingOut, setSigningOut] = useState(false);
  const brokerRequest = useRef(0);
  const [strip, setStrip] = useState<{ text: string; sub: string } | null>(null);
  const [queued, setQueued] = useState<{ text: string; n: number } | null>(null);
  const [reconnectNote, setReconnectNote] = useState<{ at: string; watchers: number; threadId: string | null } | null>(null);
  useEffect(() => {
    if (!reconnectNote) return;
    const timer = window.setTimeout(() => setReconnectNote(null), RECONNECT_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [reconnectNote]);
  // Asking something moves the chat on: the note would otherwise sit under the new question.
  const dismissNote = useCallback(() => setReconnectNote(null), []);
  const [openWatch, setOpenWatch] = useState<string | undefined>();
  const [watches, setWatches] = useState<WatchSummary[] | null>(null);
  const [watchesError, setWatchesError] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ text: string; n: number } | null>(null);
  const clearPrefill = useCallback(() => setPrefill(null), []);
  const tour = useTourLaunch();
  const [tourReady, setTourReady] = useState(false);
  const [tourMarkets, setTourMarkets] = useState<TourMarket[]>([]);
  const [tourQuestion, setTourQuestion] = useState(() => readDraft(HOMEPAGE_QUESTION));
  const [tourError, setTourError] = useState('');
  const [tourSaving, setTourSaving] = useState(false);
  const [tourGate, setTourGate] = useState(false);
  const tourSavingRef = useRef(false);
  const questionKey = `slash-tour:queued-question:${getUser()?.id ?? ''}`;
  const [savedQuestion, setSavedQuestion] = useState(() => readDraft(questionKey));

  const saveQuestion = (question: string) => {
    setSavedQuestion(question);
    saveDraft(questionKey, question);
  };

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let pending = false;
      try {
        const response = await fetch('/api/onboarding', { headers: authHeaders(), signal: controller.signal });
        if (response.ok) {
          const state = await response.json() as OnboardingState;
          if (controller.signal.aborted) return;
          setTourMarkets(state.markets);
          pending = state.pending;
        }
      } catch {
        // Chat still opens if onboarding is temporarily unavailable.
      }
      if (controller.signal.aborted) return;
      if (pending) tour.setShow(true);
      else {
        const landingQuestion = readDraft(HOMEPAGE_QUESTION);
        if (landingQuestion) setPrefill({ text: landingQuestion, n: Date.now() });
        saveDraft(HOMEPAGE_QUESTION, '');
        setTourQuestion('');
      }
      setTourReady(true);
    }
    void load();
    return () => controller.abort();
  }, [tour.setShow]);

  const [trade, setTrade] = useState<{ context: TradeContext; id: number } | null>(null);
  const openTrade = useCallback((context: TradeContext) => setTrade({ context, id: Date.now() }), []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const form = prefillFromParams(url.searchParams);
    if (!form) return;
    // These v1 order fields have no controls in the v2 prototype. Preserve
    // the full order in the existing form instead of silently changing it.
    if (form.orderType === 'SL' || form.orderType === 'SL-M' || form.product === 'MTF') {
      window.location.replace(`/${url.search}${url.hash}`);
      return;
    }
    const from = url.searchParams.get('from') === 'email' ? 'email' : 'answer';
    const rule = url.searchParams.get('rule')?.slice(0, 500);
    openTrade({ symbol: form.tradingsymbol, exchange: form.exchange, from, label: url.searchParams.get('context')?.slice(0, 500) || rule || 'Trade on Kite', rule, prefill: form, sideExplicit: url.searchParams.has('side') || url.searchParams.has('transaction_type'), quantityExplicit: url.searchParams.has('quantity'), productExplicit: url.searchParams.has('product') });
    for (const key of ['trade','tradingsymbol','exchange','side','transaction_type','quantity','product','order_type','price','trigger_price','from','rule','context']) url.searchParams.delete(key);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [openTrade]);

  const signOut = useCallback(() => {
    setSigningOut(true);
    void logout().finally(() => window.location.replace(SIGN_IN));
  }, []);
  const onSessionLost = useCallback((e: unknown) => {
    if (e instanceof SessionExpiredError) {
      clearSession();
      const returnTo = loginReturn.current;
      window.location.replace(signInUrl(returnTo.includes('trade=') ? returnTo : null));
      return true;
    }
    return false;
  }, []);

  const refreshThreads = useCallback(async () => {
    try {
      setThreads(await listThreads());
    } catch (e) {
      onSessionLost(e);
    }
  }, [onSessionLost]);
  // A new chat lists itself as soon as the proxy has made its row (the hook's session id can lag a
  // whole turn behind): refresh shortly after the send and adopt the row created since, so the sidebar
  // shows and selects it while the first answer is still streaming.
  const sentAt = useRef(0);
  const onDraftSent = useCallback(() => {
    dismissNote();
    sentAt.current = Date.now();
    for (const ms of [700, 2500, 6000]) window.setTimeout(() => void refreshThreads(), ms);
  }, [refreshThreads, dismissNote]);
  // Each draft carries its own key; the proxy stamps it on the thread it creates, so the draft adopts
  // exactly that thread — never a sibling started seconds earlier in another tab or chat.
  const chatKey = view.kind === 'draft' ? `d${view.n.toString(36)}${draftSalt}` : undefined;
  useEffect(() => {
    if (view.kind !== 'draft' || adopted || !chatKey) return;
    const mine = threads.find((t) => t.clientKey === chatKey);
    if (mine) setAdopted(mine.eveSessionId);
  }, [threads, view, adopted, chatKey]);
  // A turn running in the open chat but not attached here (opened mid-turn): follow its stored
  // history until it settles. The persist hook flushes each step as it completes.
  const openBusy = view.kind === 'thread' && detail?.busy === true;
  useEffect(() => {
    if (!openBusy || view.kind !== 'thread') return;
    const id = view.id;
    const timer = window.setInterval(() => {
      getThread(id)
        .then((d) => {
          detailCache.current.set(d.id, d);
          setDetail((prev) => (prev && prev.id === d.id ? d : prev));
          if (!d.busy) void refreshThreads();
        })
        .catch(() => {});
    }, 2500);
    return () => window.clearInterval(timer);
  }, [openBusy, view, refreshThreads]);
  // While a chat the user is not looking at is still answering, keep the sidebar's spinner honest.
  const anyBackgroundBusy = threads.some((t) => t.busy && !(view.kind === 'thread' && view.id === t.id));
  useEffect(() => {
    if (!anyBackgroundBusy) return;
    const timer = window.setInterval(() => void refreshThreads(), 3000);
    return () => window.clearInterval(timer);
  }, [anyBackgroundBusy, refreshThreads]);
  const refreshBroker = useCallback(async () => {
    const request = ++brokerRequest.current;
    try {
      const status = await getBrokerStatus();
      if (request === brokerRequest.current) setBroker(status);
    } catch (e) {
      onSessionLost(e);
    }
  }, [onSessionLost]);
  const refreshUsage = useCallback(async () => {
    try {
      setUsage(await fetchUsage());
    } catch {
      // credits are a courtesy line; the chat works without them
    }
  }, []);
  const refreshPaused = useCallback(async () => {
    try {
      const ws = await listWatches();
      setPaused(ws.filter((w) => w.status === 'PAUSED' && w.pausedBy === 'broker').length);
    } catch {
      setPaused(0);
    }
  }, []);

  useEffect(() => {
    const back = consumeKiteReturn();
    if (back?.outcome === 'error') setNotice(`Zerodha login did not complete: ${back.reason}`);
    void refreshThreads();
    void refreshBroker();
    void refreshUsage();
  }, [refreshThreads, refreshBroker, refreshUsage]);

  const auth = authOf(broker);
  const connected = auth === 'kite';
  useEffect(() => {
    if (auth === 'ended' || broker?.status === 'disconnected') void refreshPaused();
    else setPaused(0);
  }, [auth, broker?.status, refreshPaused]);

  // The Watchers screen: the whole alert log, refreshed while it is open.
  const refreshWatches = useCallback(async () => {
    try {
      setWatches(await listWatches(100));
      setWatchesError(null);
    } catch (e) {
      // A failed refresh keeps the list on screen; a failed FIRST load shows the error with a retry.
      if (!onSessionLost(e)) setWatchesError('Couldn’t load your watchers.');
    }
  }, [onSessionLost]);
  useEffect(() => {
    // The new design shows running watchers on every screen; elsewhere they refresh less often.
    if (view.kind !== 'watchers' && !newDesign) return;
    void refreshWatches();
    const t = window.setInterval(() => void refreshWatches(), view.kind === 'watchers' ? WATCH_REFRESH_MS : WATCH_STRIP_MS);
    return () => window.clearInterval(t);
  }, [view.kind, refreshWatches, newDesign]);

  // Threads already opened come back instantly from this cache (then refresh in the background);
  // a first open shows the skeleton instead of the empty hero. A cached copy is only trusted while
  // the list shows no newer activity and no turn was running when it was taken.
  const detailCache = useRef(new Map<string, ThreadDetail>());
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  useEffect(() => {
    if (view.kind !== 'thread') {
      setDetail(null);
      return;
    }
    let cancelled = false;
    const cached = detailCache.current.get(view.id);
    const listed = threadsRef.current.find((t) => t.id === view.id);
    setDetail(cached && !cached.busy && (!listed || listed.updatedAt === cached.updatedAt) && !listed?.busy ? cached : null);
    getThread(view.id)
      .then((d) => {
        detailCache.current.set(d.id, d);
        if (!cancelled) setDetail(d);
      })
      .catch((e) => {
        if (!onSessionLost(e)) setView({ kind: 'draft', n: Date.now() });
      });
    return () => {
      cancelled = true;
    };
  }, [view, onSessionLost]);

  // The browser lost a turn's stream ("network error") while the server kept answering. Before, Try again
  // sent the question into a NEW session — a second chat with the same title — and the first answer finished
  // out of sight. The turn still runs under its thread: open that thread and follow its stored history (the
  // same path as a chat opened mid-turn); the hook remounts on the thread with its real session cursor.
  const onStreamDropped = useCallback(async (): Promise<boolean> => {
    let id: string | undefined;
    if (view.kind === 'thread') id = view.id;
    else if (view.kind === 'draft' && chatKey) {
      // The proxy stamped this draft's key on the thread row before the first event; the sidebar may just
      // not have refreshed yet.
      let list = threadsRef.current;
      id = list.find((t) => t.clientKey === chatKey)?.id;
      if (!id) {
        try {
          list = await listThreads();
          setThreads(list);
        } catch (e) {
          onSessionLost(e);
          return false;
        }
        id = list.find((t) => t.clientKey === chatKey)?.id;
      }
    }
    if (!id) return false;
    detailCache.current.delete(id);
    setResumeNonce((n) => n + 1);
    setView({ kind: 'thread', id });
    return true;
  }, [view, chatKey, onSessionLost]);

  // --- Connect Kite: one dialog for the first connection and every reconnect ---
  const wasEnded = useRef(false);
  wasEnded.current = auth === 'ended';
  const viewRef = useRef(view);
  viewRef.current = view;
  const kite = useKiteConnect({
    onConnected: (st) => {
      brokerRequest.current++;
      setBroker(st);
      setLastFailed(false);
      setNotice(null);
      const u = untilSix(st.expiresAt ? new Date(st.expiresAt) : null);
      setStrip({ text: 'Kite connected until 6:00 AM', sub: `${u.txt} left · read-only` });
      window.setTimeout(() => setStrip(null), STRIP_MS);
      if (wasEnded.current) {
        const at = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
        setReconnectNote({ at, watchers: paused, threadId: viewRef.current.kind === 'thread' ? viewRef.current.id : null });
      }
      void refreshThreads();
    },
    onFailed: (reason) => setNotice(reason),
  });
  const emailLinkHandled = useRef(false);
  useEffect(() => {
    if (!tourReady || emailLinkHandled.current) return;
    emailLinkHandled.current = true;
    const url = new URL(window.location.href);
    if (url.searchParams.get('emailSettings') === '1') setAccountOpen(true);
    if (url.searchParams.get('view') === 'watchers') setView({ kind: 'watchers' });
    const thread = url.searchParams.get('thread');
    if (thread) setView({ kind: 'thread', id: thread }); // The API checks ownership.
    const connect = url.searchParams.get('connect');
    if (connect === '1' || connect === 'faq') {
      kite.openDialog();
      if (connect === 'faq') kite.faq();
    }
    const fix = url.searchParams.get('fixWatcher');
    if (fix) void listWatches().then(items => {
      const watch = items.find(w => w.id === fix);
      if (!watch) { toast('Watcher not found.'); return; }
      // A draft only: an email link never runs code or restarts a watcher.
      setView({ kind: 'draft', n: Date.now() });
      setPrefill({ text: `Help fix my watcher “${watch.label}”.\nError: ${watch.lastError ?? 'Not recorded'}\n\nScript:\n${watch.script}`, n: Date.now() });
    }).catch(() => toast('Could not load the watcher. Please try again.'));
    for (const key of ['emailSettings', 'view', 'thread', 'connect', 'fixWatcher']) url.searchParams.delete(key);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [tourReady, kite]);
  const sendSavedQuestion = useCallback((question: string) => {
    setAdopted(null);
    setView({ kind: 'draft', n: Date.now() });
    setQueued({ text: question, n: Date.now() });
    setPrefill(null);
  }, []);
  const onDialogDone = useCallback(() => {
    kite.done();
    const question = kite.pendingQuestion || savedQuestion;
    if (question) {
      setSentRestoredQuestion(question);
      sendSavedQuestion(question);
      kite.clearPending();
    }
  }, [kite, savedQuestion, sendSavedQuestion]);
  const [sentRestoredQuestion, setSentRestoredQuestion] = useState('');
  useEffect(() => {
    if (!tourReady || tour.show || broker?.status !== 'active' || kite.open ||
        !savedQuestion || sentRestoredQuestion === savedQuestion) return;
    setSentRestoredQuestion(savedQuestion);
    sendSavedQuestion(savedQuestion);
  }, [tourReady, tour.show, broker?.status, kite.open, savedQuestion, sentRestoredQuestion, sendSavedQuestion]);

  const clearQueued = () => {
    if (queued?.text === savedQuestion) saveQuestion('');
    setSentRestoredQuestion('');
    setQueued(null);
  };

  const openKite = (question?: string) => kite.openDialog(question ?? (savedQuestion || kite.pendingQuestion));
  const gateTap = (question?: string) => {
    if (!tourGate && !savedQuestion) {
      openKite(question);
      return;
    }
    if (question) {
      saveQuestion(question);
      toast('Saved. It runs once Kite connects.', 3600);
    }
    tour.pulseGate();
  };
  const finishTour = async (markets: TourMarket[], connect: boolean) => {
    if (tourSavingRef.current) return;
    tourSavingRef.current = true;
    setTourSaving(true);
    setTourError('');
    try {
      const response = await fetch('/api/onboarding', {
        method: 'PUT',
        headers: { ...authHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ markets }),
      });
      if (response.status === 401) throw new SessionExpiredError();
      if (!response.ok) throw new Error();
      setTourMarkets(markets);
      if (tourQuestion) saveQuestion(tourQuestion);
      saveDraft(HOMEPAGE_QUESTION, '');
      setTourGate(true);
      if (connect && broker?.status !== 'active') openKite(tourQuestion || undefined);
      tour.finish(!connect);
    } catch (error) {
      if (!onSessionLost(error)) setTourError('Could not save your choices. Try again.');
    } finally {
      tourSavingRef.current = false;
      setTourSaving(false);
    }
  };

  const [lastFailed, setLastFailed] = useState(false);
  const closeDialog = useCallback(() => {
    setLastFailed(kite.state.mode === 'fail' || kite.state.mode === 'timeout' || kite.state.mode === 'blocked');
    kite.close();
  }, [kite]);

  useEffect(() => {
    if (!accountOpen) return;
    const timer = window.setInterval(() => setAccountNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [accountOpen]);

  useEffect(() => {
    if (broker?.status !== 'active' || !broker.expiresAt) return;
    const expiresAt = Date.parse(broker.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt - Date.now() > 2_147_483_647) return;
    const timer = window.setTimeout(() => {
      // Close the composer at the known expiry even if the status request fails.
      setBroker((current) => current === broker ? { ...current, status: 'token_expired' } : current);
      void refreshBroker();
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [broker, refreshBroker]);

  const disconnectKite = async () => {
    brokerRequest.current++;
    try {
      const status = await disconnectBroker();
      brokerRequest.current++;
      setBroker(status);
      setLastFailed(false);
      setNotice(null);
      setStrip(null);
      setReconnectNote(null);
      if (view.kind === 'watchers') void refreshWatches();
      toast('Kite disconnected. Chat and watchers are paused.', 3200);
    } catch (error) {
      if (!onSessionLost(error)) {
        void refreshBroker();
        throw error;
      }
    }
  };

  const expiredEarly = broker?.status === 'token_expired' && accountKite(broker, paused, Date.now(), false).expired;
  const gate: ShellGate | undefined = connected
    ? undefined
    : broker?.status === 'disconnected'
      ? { text: 'Kite is disconnected. Connect to ask.', action: 'Connect Kite', onAction: () => openKite() }
    : auth === 'ended'
      ? lastFailed
        ? { text: 'Kite login didn’t finish. Nothing changed.', action: 'Try again', onAction: () => openKite() }
        : { text: notice ?? (expiredEarly ? 'Kite session expired. Reconnect to ask.' : 'Kite session ended at 6:00. Reconnect to ask.'), action: 'Reconnect Kite', onAction: () => openKite() }
      : { text: notice ?? GATE_TEXT, action: 'Connect Kite', onAction: () => openKite() };

  const sessions: ShellSession[] = threads.map((t) => ({ id: t.id, title: t.title ?? 'New chat', updatedAt: t.updatedAt, busy: t.busy }));
  const adoptedThread = adopted ? threads.find((t) => t.eveSessionId === adopted) : undefined;
  const currentId = view.kind === 'thread' ? view.id : view.kind === 'draft' ? (adoptedThread?.id ?? null) : null;

  const removeThread = async (id: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (currentId === id) setView({ kind: 'draft', n: Date.now() });
    try {
      await deleteThread(id);
    } finally {
      void refreshThreads();
    }
  };
  const rename = async (id: string, title: string) => {
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, title } : t)));
    try {
      await renameThread(id, title);
    } catch {
      void refreshThreads();
    }
  };

  const replaceWatch = (u: WatchSummary) => setWatches((prev) => prev?.map((w) => (w.id === u.id ? u : w)) ?? prev);
  const mutate = async (w: W8, action: 'pause' | 'resume' | 'cancel', done: string) => {
    try {
      replaceWatch(await mutateWatch(w.id, action));
      toast(done);
    } catch (e) {
      if (!onSessionLost(e)) toast(e instanceof Error ? e.message : 'That didn’t work. Try again.');
    }
  };
  const openDraftWith = (text: string, send = false) => {
    setAdopted(null);
    setView({ kind: 'draft', n: Date.now() });
    if (send) setQueued({ text, n: Date.now() });
    else setPrefill({ text, n: Date.now() });
  };
  const watcherActions = {
    onOpenEmails: () => setAccountOpen(true),
    onPause: (w: W8) => mutate(w, 'pause', `${w.sym} paused. It stops checking until you resume.`),
    onResume: (w: W8) => mutate(w, 'resume', `${w.sym} is watching again. The next check sets a new baseline.`),
    onCancel: (w: W8) => mutate(w, 'cancel', `${w.sym} cancelled. It moved to Finished.`),
    onOpenChat: (w: W8) => {
      if (w.threadId) setView({ kind: 'thread', id: w.threadId });
      else toast('This watcher was set up outside this app (in Claude or ChatGPT), so there is no chat to open.');
    },
    onTrade: (w: W8) => openTrade({ symbol: w.sym, exchange: w.ex, from: 'watcher', label: w.rule, rule: w.rule }),
    onReconnect: () => kite.openDialog(),
    onFix: (w: W8) => {
      const text = `My watcher on ${w.sym} (“${w.rule}”) stopped: ${w.error ?? 'the script failed'}. Please fix its script.`;
      if (w.threadId) {
        setView({ kind: 'thread', id: w.threadId });
        setPrefill({ text, n: Date.now() });
      } else openDraftWith(text);
    },
    onWatchAgain: (w: W8) => openDraftWith(`Tell me when ${w.sym}: ${w.rule}`),
    onAskExample: (q: string) => openDraftWith(q, true),
  };

  const extras: ShellExtras | undefined = newDesign
    ? {
        watcherList: (watches ?? []).map((w) => toW8(w)),
        source: connected ? 'realtime' : 'off',
        kiteLine: broker?.status === 'token_expired' && expiredEarly ? 'Kite session expired' : undefined,
        onOpenWatcher: (id) => {
          setOpenWatch(id ?? undefined);
          setView({ kind: 'watchers' });
        },
        onDisconnectKite: () => void disconnectKite().catch(() => toast('Could not disconnect Kite. Please try again.')),
        onSignOut: signOut,
        onShareChat: (id) => {
          copyLater(getThread(id).then((d) => transcript(d.messages)))
            .then(() => toast('Chat copied. Paste it where you want to share it.'))
            .catch((e: unknown) => {
              if (!onSessionLost(e)) toast('Could not copy this chat. Please try again.');
            });
        },
      }
    : undefined;
  const shell = {
    extras,
    sessions,
    currentId,
    auth,
    kiteUntil: broker?.expiresAt ? new Date(broker.expiresAt) : null,
    statusLine: broker?.status === 'disconnected' ? (<><i />Kite disconnected</>) : auth === 'ended'
      ? (<><i />{expiredEarly ? 'Kite session expired' : 'Kite ended at 6:00 AM'}</>)
      : undefined,
    gate: gate && auth === 'ended' && view.kind === 'watchers' ? { ...gate, text: expiredEarly ? 'Kite session expired. Your watchers are paused until you reconnect.' : 'Kite session ended at 6:00. Your watchers are paused until you reconnect.' } : gate,
    email: getUser()?.email ?? undefined,
    onOpenWatchers: () => setView({ kind: 'watchers' }),
    accountInitial: (getUser()?.email ?? 'Y').slice(0, 1).toUpperCase(),
    creditsLeft: usage?.leftPct ?? 100,
    limits: {
      credits: usage ? (usage.monthUsd >= usage.allowanceUsd || usage.leftPct === 0 ? 'out' : usage.leftPct <= usage.lowPct ? 'low' : null) : null,
      chat: view.kind === 'thread' ? (detail?.limit ?? null) : null,
      resetsOn: usage?.resetsOn,
      carry: detail?.carry ?? '',
      onPlans: () => {
        setAccountNow(Date.now());
        setAccountOpen(true);
        void refreshUsage();
      },
      onWait: () => toast('Fine. Your chats stay open to read.', 3200),
      onNewChat: () => {
        setAdopted(null);
        setView({ kind: 'draft', n: Date.now() });
      },
      onCarry: () => {
        setCarry(detail?.carry || null);
        setAdopted(null);
        setView({ kind: 'draft', n: Date.now() });
      },
    } satisfies ShellLimits,
    carry: carry && view.kind === 'draft' ? { text: carry, onDismiss: () => setCarry(null) } : null,
    composerGate: connected ? undefined : auth === 'ended' ? ('off' as const) : ('readonly' as const),
    composerPlaceholder: connected ? undefined : auth === 'ended' ? 'Reconnect Kite to ask' : 'Connect Kite to start asking',
    onGateTap: gateTap,
    gatePulseKey: tour.pulse,
    gateQuestion: savedQuestion ? <TourQuestion label="saved for later" question={savedQuestion} sample /> : undefined,
    waitingQuestion: savedQuestion || kite.pendingQuestion,
    starters: tourGate || tourMarkets.length ? tourStarters(tourMarkets) : undefined,
    connectedStrip: strip,
    pausedWatchers: paused,
    view: view.kind === 'watchers' ? ('watchers' as const) : ('chat' as const),
    watchers:
      view.kind === 'watchers' ? (
        <WatchersScreen
          actions={watcherActions}
          initialSelected={openWatch}
          key={openWatch ?? 'list'}
          email={getUser()?.email ?? ''}
          error={watchesError}
          loading={watches === null}
          onRetry={() => {
            setWatchesError(null);
            void refreshWatches();
          }}
          watchers={(watches ?? []).map((w) => toW8(w))}
        />
      ) : null,
    onNewChat: () => {
      setAdopted(null);
      setView({ kind: 'draft', n: Date.now() });
    },
    onOpenChat: (id: string) => {
      if (view.kind === 'draft' && id === adoptedThread?.id) return;
      setAdopted(null);
      setView({ kind: 'thread', id });
    },
    onDeleteChat: (id: string) => void removeThread(id),
    onRenameChat: (id: string, title: string) => void rename(id, title),
    onWatchers: () => {
      setOpenWatch(undefined);
      setView({ kind: 'watchers' });
    },
    onAccount: () => {
      setAccountNow(Date.now());
      setAccountOpen(true);
      void refreshBroker();
      void refreshUsage();
      if (broker?.status === 'token_expired' || broker?.status === 'disconnected') void refreshPaused();
    },
    onConnectKite: () => openKite(),
    onTrade: openTrade,
  };

  const settled = () => {
    void refreshThreads();
    // The persist hook writes the title (and, on a slow deploy, the owner) a beat after the turn ends.
    window.setTimeout(() => void refreshThreads(), 1500);
    void refreshBroker();
    void refreshUsage();
    // The chat's long/full state is judged server-side from the turn just stored.
    const v = viewRef.current;
    if (v.kind === 'thread') {
      getThread(v.id)
        .then((d) => setDetail((prev) => (prev && prev.id === d.id ? { ...prev, limit: d.limit, carry: d.carry } : prev)))
        .catch(() => {});
    }
  };

  const dialog = (<>
    {accountOpen ? (
      <AccountPanel
        open={!kite.open}
        email={getUser()?.email ?? ''}
        kite={accountKite(broker, paused, accountNow, lastFailed)}
        usage={accountUsage(usage)}
        connectorUrl={connectorUrl}
        connectorNote="Your Kite connection is shared."
        emailPreferences
        chatGpt={{ title: 'In review', description: '' }}
        onClose={() => setAccountOpen(false)}
        onConnect={() => kite.openDialog()}
        onCancelConnect={kite.cancel}
        onDisconnect={disconnectKite}
        onSignOut={signOut}
        signingOut={signingOut}
      />
    ) : null}
    <KiteDialog
      mode={kite.state.mode}
      onBack={kite.back}
      onCancel={kite.cancel}
      onClose={closeDialog}
      onDone={onDialogDone}
      onFaq={kite.faq}
      onHelp={() => toast('A short how-to on logging in to Kite is coming.')}
      onNotNow={closeDialog}
      onReportBlocked={kite.reportBlocked}
      onStart={kite.start}
      open={kite.open}
      pendingQuestion={kite.pendingQuestion}
      reason={kite.state.reason}
      secondsLeft={kite.state.secondsLeft}
    />
    {trade ? <TradeDialog apiKey={broker?.publisherApiKey ?? null} context={trade.context} key={trade.id} onClose={() => setTrade(null)} onReconnect={() => kite.openDialog()} onSessionLost={onSessionLost} /> : null}
  </>);

  // Hidden for now (user, 2026-11-30): set to true to show the "Kite connected at … Open Watchers" note again.
  const SHOW_RECONNECT_NOTE = false;
  const noteFor = (threadId: string | null) =>
    SHOW_RECONNECT_NOTE && reconnectNote && reconnectNote.threadId === threadId ? (
      <div className="sy9">
        <i />
        <div>
          <b>
            Kite connected at <span className="tm">{reconnectNote.at}</span>
          </b>
          , until 6:00 AM tomorrow.{reconnectNote.watchers === 1 ? ' Your watcher is running again.' : reconnectNote.watchers ? ` Your ${reconnectNote.watchers} watchers are running again.` : ''}{' '}
          <a href="/" onClick={(e) => { e.preventDefault(); setView({ kind: 'watchers' }); }}>
            Open Watchers
          </a>
        </div>
      </div>
    ) : null;

  const renderChat = () => {
    if (view.kind === 'thread') {
      if (!detail) {
        return (
          <>
            <Conversation {...shell} history={[]} key={`loading:${view.id}`} loading title={threads.find((t) => t.id === view.id)?.title ?? ''} />
            {dialog}
          </>
        );
      }
      return (
        <>
          <Conversation
            {...shell}
            afterThread={noteFor(detail.id)}
            history={detail.messages}
            // While a turn runs in the background the history is polled into place; the hook is
            // remounted with the final stream cursor once the turn settles.
            key={`thread:${detail.id}:${resumeNonce}:${detail.busy ? 'live' : detail.streamIndex}`}
            onKiteExpired={refreshBroker}
            onStreamDropped={onStreamDropped}
            onSent={dismissNote}
            onTurnSettled={settled}
            onPrefilled={clearPrefill}
            prefillText={prefill?.text}
            queued={connected ? queued : null}
            onQueuedSent={clearQueued}
            remoteBusy={detail.busy}
            session={{ sessionId: detail.eveSessionId, streamIndex: detail.streamIndex }}
            title={detail.title}
          />
          {dialog}
        </>
      );
    }
    const draftKey = view.kind === 'draft' ? view.n : 'watchers';
    return (
      <>
        <Conversation
          {...shell}
          afterThread={noteFor(null)}
          history={[]}
          key={`draft:${draftKey}`}
          onKiteExpired={refreshBroker}
          onStreamDropped={onStreamDropped}
          onQueuedSent={clearQueued}
          chatKey={chatKey}
          onSent={onDraftSent}
          onSessionCreated={(sid) => {
            setAdopted(sid);
            setCarry(null);
            void refreshThreads();
          }}
          onTurnSettled={settled}
          onPrefilled={clearPrefill}
          prefillText={prefill?.text}
          queued={connected ? queued : null}
          title={adoptedThread?.title ?? null}
        />
        {dialog}
      </>
    );
  };

  if (!tourReady) return null;
  return <>
    <div className={tour.launch ? 'tour-launch' : undefined} inert={tour.show && !tour.launch}>
      {renderChat()}
      {!kite.open && !accountOpen && !trade && <TourHelp onReplay={() => {
        setTourQuestion(savedQuestion);
        tour.setShow(true);
      }} />}
    </div>
    {tour.show && <div className={tour.launch ? 'tour-exit' : undefined} inert={tour.launch}>
      <Tour error={tourError} initialMarkets={tourMarkets} onFinish={(markets, connect) => void finishTour(markets, connect)} question={tourQuestion} sample saving={tourSaving} />
    </div>}
  </>;
}
