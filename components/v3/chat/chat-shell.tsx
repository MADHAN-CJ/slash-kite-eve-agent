'use client';

import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type ChatShellProps, renewalDay } from '@/components/v2/chat/chat-shell';
import type { ComposerHandle } from '@/components/v2/chat/composer';
import { useViewportHeight } from '@/components/v2/chat/use-viewport-height';
import type { W8 } from '@/lib/v2/watcher-view';
import { running } from '@/lib/v3/watch-line';
import { Composer } from './composer';
import { Icon, type IconId } from './icon';
import { SearchChats } from './search';
import { abort, type Flight, land, stillMotion, takeOff } from './send-motion';
import { Sidebar, useRail, useSidebarWidth } from './sidebar';
import { type PriceSource, Ticker, WatchPills } from './ticker';

/**
 * The chat app's frame (markets-hero ux/explore/chat-app): sidebar, watcher
 * strip, the empty "ask" screen and the message box. Same DOM and class names,
 * so styles/v3 apply unchanged. It takes the props of the shell it replaces
 * plus what the new design shows in more places, and holds no data itself.
 */

export interface ShellExtras {
  /** Every watcher; the strip and the pills show the running ones. */
  readonly watcherList: readonly W8[];
  readonly onOpenWatcher: (id: string | null) => void;
  readonly source: PriceSource;
  readonly onSource?: (source: 'realtime' | 'delayed') => void;
  readonly kiteLine?: string;
  readonly onDisconnectKite?: () => void;
  readonly onHelp?: () => void;
  /** Copies the whole chat as text. */
  readonly onShareChat?: (id: string) => void;
  readonly onSignOut?: () => void;
}

const STARTERS = ['Where’s support on Reliance?', 'Tell me when Crude oil crosses 6,000', 'What’s RSI saying on TCS?', 'Scan for stocks with RSI under 30'] as const;
const PHONE = '(max-width:860px)';
const NEAR_END = 90;
/** Longer than the lift-off and the first render of the question. */
const FLIGHT_LOST_MS = 1500;

function Notice({ tone = '', icon, title, text, className = '', id, children }: { readonly tone?: '' | 'ok' | 'warn' | 'sky'; readonly icon: IconId | 'spin'; readonly title: ReactNode; readonly text?: ReactNode; readonly className?: string; readonly id?: string; readonly children?: ReactNode }) {
  return (
    <div className={['al', tone, className].filter(Boolean).join(' ')} id={id} role={tone === 'warn' ? 'status' : undefined}>
      {icon === 'spin' ? <span className="spn" /> : <Icon id={icon} />}
      <div>
        <b>{title}</b>
        {text ? <span>{text}</span> : null}
      </div>
      {children}
    </div>
  );
}

/** What replaces the box (credits gone, chat full) or sits above it (chat long, credits low). */
function LimitNotice({ limits }: { readonly limits: NonNullable<ChatShellProps['limits']> }) {
  const button = (label: string, action?: () => void) =>
    action ? (
      <button className="btn sm" onClick={action} type="button">
        {label}
      </button>
    ) : null;
  if (limits.credits === 'out')
    return (
      <Notice className="longbar" icon="s-credits" text={`They come back on ${renewalDay(limits.resetsOn)}. Your chats stay here to read.`} title="You’ve used this month’s credits">
        {button('See usage', limits.onPlans)}
      </Notice>
    );
  if (limits.chat === 'full')
    return (
      <Notice className="longbar" icon="i-info" text="Start a new one. We’ll carry over a short summary, so you don’t lose your place." title="This chat is full">
        {button('New chat', limits.onCarry)}
      </Notice>
    );
  if (limits.chat === 'long')
    return (
      <Notice className="longbar" icon="i-info" text="Answers may slow down. A new chat will answer faster." title="This chat is getting long">
        {button('New chat', limits.onNewChat)}
      </Notice>
    );
  return null;
}

export function ChatShell(p: ChatShellProps & ShellExtras) {
  const view = p.view ?? 'chat';
  const fresh = p.empty && view === 'chat';
  const blocked = p.limits?.credits === 'out' || p.limits?.chat === 'full';
  useViewportHeight();
  const { rail, moving, toggle } = useRail();
  const { width, dragging, handle: resizer } = useSidebarWidth();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [atEnd, setAtEnd] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const composer = useRef<ComposerHandle | null>(null);

  // One box serves both places, so both of the caller's handles point at it.
  const setComposer = useCallback(
    (h: ComposerHandle | null) => {
      composer.current = h;
      for (const ref of [p.dockRef, p.heroRef]) {
        if (typeof ref === 'function') ref(h);
        else if (ref) ref.current = h;
      }
    },
    [p.dockRef, p.heroRef],
  );

  const now = useRef(p);
  now.current = p;
  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const shut = () => setDrawer(false);
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        shut();
        setSearch(true);
      } else if (e.key === 'Escape' && !e.defaultPrevented) {
        shut();
        setSearch(false);
        if (now.current.busy) now.current.onStop();
      }
    };
    phone.addEventListener('change', shut);
    window.addEventListener('keydown', key);
    return () => {
      phone.removeEventListener('change', shut);
      window.removeEventListener('keydown', key);
    };
  }, []);

  // --- sending from the empty screen ---
  const flight = useRef<Flight | null>(null);
  const leaving = useRef(false);
  const send = (text: string): boolean => {
    if (leaving.current) return false;
    if (!fresh || !dock.current || stillMotion()) {
      p.onAsk(text);
      return true;
    }
    leaving.current = true;
    void takeOff(dock.current, text).then((f) => {
      leaving.current = false;
      flight.current = f;
      now.current.onAsk(text);
      window.setTimeout(() => {
        if (flight.current !== f) return;
        flight.current = null;
        abort(dock.current, f);
      }, FLIGHT_LOST_MS);
    });
    return true;
  };
  useLayoutEffect(() => {
    const f = flight.current;
    if (fresh || !f || !dock.current) return;
    flight.current = null;
    const bubbles = thread.current?.querySelectorAll<HTMLElement>('.msg.me');
    land(dock.current, bubbles?.[bubbles.length - 1] ?? null, f);
  }, [fresh]);

  // --- the reader stays at the end of an answer until they scroll up ---
  const stick = useRef(true);
  const busy = useRef(p.busy);
  busy.current = p.busy;
  const measure = () => {
    const el = scroller.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END;
    setAtEnd(stick.current);
  };
  const toEnd = (behavior: ScrollBehavior = 'auto') => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior });
  useEffect(() => {
    const list = thread.current;
    if (!list) return;
    const mo = new MutationObserver((records) => {
      if (stick.current && (busy.current || records.some((r) => r.target === list && r.addedNodes.length > 0))) toEnd();
    });
    mo.observe(list, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a conversation opens at its end, with the caret in the box
  useEffect(() => {
    if (view !== 'chat') return;
    stick.current = true;
    setAtEnd(true);
    toEnd();
    if (!p.composerGate && !p.composerDisabled) composer.current?.focus();
  }, [p.currentId, p.empty, view]);

  const shut = (then: () => void) => () => {
    setDrawer(false);
    then();
  };
  const startWith = (text: string) => {
    if (p.composerGate) p.onGateTap?.(text);
    else composer.current?.setValue(text);
  };

  return (
    <>
      <div className={['app', rail && !drawer ? 'rail' : '', drawer ? 'drawer' : '', dragging ? 'rsz' : ''].filter(Boolean).join(' ')} id="app" style={{ '--sbw': `${width}px` } as CSSProperties}>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes the drawer */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the backdrop only closes */}
        <div className="scrim" hidden={!drawer} onClick={() => setDrawer(false)} />
        <Sidebar
          auth={p.auth}
          creditsLeft={p.creditsLeft}
          currentId={p.currentId}
          initial={p.accountInitial}
          kiteLine={p.kiteLine}
          moving={moving}
          name={p.accountName}
          onConnectKite={shut(p.onConnectKite)}
          onDeleteChat={p.onDeleteChat}
          onDisconnectKite={p.onDisconnectKite}
          onHelp={p.onHelp && shut(p.onHelp)}
          onNewChat={shut(p.onNewChat)}
          onOpenChat={(id) => shut(() => p.onOpenChat(id))()}
          onRail={() => (window.matchMedia(PHONE).matches ? setDrawer(false) : toggle())}
          onRenameChat={p.onRenameChat}
          onShareChat={p.onShareChat}
          onSearch={shut(() => setSearch(true))}
          onSettings={shut(p.onAccount)}
          onSignOut={p.onSignOut}
          onWatchers={shut(p.onWatchers)}
          pausedWatchers={p.pausedWatchers ?? 0}
          rail={rail && !drawer}
          resizer={resizer}
          runningWatchers={running(p.watcherList).length}
          sessions={p.sessions}
          view={view}
        />
        <main className={['main', fresh ? 'fresh' : '', blocked ? 'islong' : ''].filter(Boolean).join(' ')}>
          <Ticker onOpen={p.onOpenWatcher} paused={p.pausedWatchers} source={p.source} watchers={p.watcherList} />
          <header className="top">
            <button aria-expanded={drawer} aria-label="Open menu" className="btn ico ghost mob" id="menu" onClick={() => setDrawer(true)} type="button">
              <Icon id="i-menu" />
            </button>
            <div className="ttl" id="ttl">
              {view === 'chat' ? (fresh ? 'New chat' : p.title) : ''}
            </div>
            <div className="tr">
              <button aria-label="New chat" className="btn ico ghost mob" id="mnew" onClick={p.onNewChat} type="button">
                <Icon id="i-pen" />
              </button>
            </div>
          </header>
          <div className="mid">
            <div className="scroll" id="scroll" onScroll={measure} ref={scroller}>
              <div aria-live="polite" className="col" hidden={view !== 'chat'} id="thread" ref={thread}>
                {p.children}
              </div>
              <div hidden={view === 'chat'} id="wview">
                {p.watchers}
              </div>
            </div>
            <button
              className={!atEnd && !fresh && view === 'chat' ? 'btn toend on' : 'btn toend'}
              id="toend"
              onClick={() => {
                stick.current = true;
                toEnd('smooth');
              }}
              tabIndex={atEnd ? -1 : 0}
              type="button"
            >
              <Icon id="i-down2" />
              Latest
            </button>
          </div>
          <div className="dock" hidden={view !== 'chat'} ref={dock}>
            <div className="col">
              {fresh ? <WatchPills onOpen={p.onOpenWatcher} watchers={p.watcherList} /> : null}
              <div className="hello">
                <h2>Ask about a stock, a level or an indicator</h2>
              </div>
              {p.connectedStrip ? <Notice icon="i-check" text={p.connectedStrip.sub} title={p.connectedStrip.text} tone="ok" /> : null}
              {p.gate ? (
                <Notice icon={p.gate.busy ? 'spin' : 'i-warn'} id="mban" title={p.gate.text} tone={p.gate.busy ? 'sky' : 'warn'}>
                  {p.gate.busy ? (
                    <button className="btn sm ghost" onClick={p.gate.busy.onCancel} type="button">
                      Cancel
                    </button>
                  ) : (
                    <button className="btn sm" onClick={p.gate.onAction} type="button">
                      {p.gate.action}
                    </button>
                  )}
                </Notice>
              ) : null}
              {p.waitingQuestion && p.composerGate ? <Notice icon="s-clock" text={p.waitingQuestion} title="Your question runs once Kite connects" /> : null}
              {p.carry ? (
                <Notice icon="i-info" text={p.carry.text} title="Carried over from your last chat">
                  <button aria-label="Remove" className="btn ico ghost" onClick={p.carry.onDismiss} type="button">
                    <Icon id="i-x" />
                  </button>
                </Notice>
              ) : null}
              {p.limits ? <LimitNotice limits={p.limits} /> : null}
              {p.dockNotice}
              {p.dockAbove}
              <Composer
                busy={p.busy}
                gate={p.composerGate}
                handle={setComposer}
                initialValue={p.draft}
                onGateTap={() => p.onGateTap?.()}
                onSend={send}
                onSource={p.onSource}
                onStop={p.onStop}
                placeholder={p.composerPlaceholder}
                source={p.source}
              />
              <div className="sug starts" id="starts">
                {(p.starters ?? STARTERS).map((t) => (
                  <button key={t} onClick={() => startWith(t)} type="button">
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
      {search ? <SearchChats onClose={() => setSearch(false)} onOpen={p.onOpenChat} sessions={p.sessions} /> : null}
      <div className="toast2" id="toast2" role="status" />
    </>
  );
}
