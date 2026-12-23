'use client';

import { useEffect, useState } from 'react';
import type { ChatShellProps, ShellAuth, ShellSession } from '@/components/v2/chat/chat-shell';
import { toast } from '@/components/v2/chat/toast';
import { ChatShell } from '@/components/v3/chat/chat-shell';
import type { PriceSource } from '@/components/v3/chat/ticker';
import { applyTheme } from '@/lib/client/theme';
import type { W8 } from '@/lib/v2/watcher-view';

/**
 * The new chat shell on the mockup's own made-up chats and watchers.
 * States: new · many · nowatch · nochats · ended · failed · waiting · gate ·
 * delayed · strip · chat · busy · long · full · out · carry · watchers
 */

const TITLES = [
  'Nifty support and resistance levels for Thursday’s weekly expiry',
  'Crude oil range this week',
  'Bank Nifty RSI on the 15 minute chart compared with last week',
  'Gold vs the dollar, 3 months',
  'Scan for stocks with RSI under 30 and rising volume',
  'TCS earnings gap history',
];
const SESSIONS: ShellSession[] = TITLES.map((title, i) => ({ id: `c${i}`, title, updatedAt: `2026-11-${25 - i}T09:00:00Z` }));

const watcher = (id: string, sym: string, rule: string, now: string, level: number | null, direction: W8['direction'], st: W8['st'] = 'watching'): W8 => ({
  id, sym, rule, now, level, direction, st, ex: 'NSE', kitePaused: false, every: '15 min', ends: '25 Dec', ended: '', lastChecked: '14:30', started: false,
  firstCheck: null, error: null, metSince: null, alerts: [], script: '', threadId: null, chat: null,
});
const TWO = [watcher('w1', 'RELIANCE', 'A 15-min candle closes below 2,861', '2948', 2861, 'below'), watcher('w2', 'NIFTY', 'RSI(14) on 15 min goes under 30', '41', 30, 'below'), watcher('w3', 'NVDA', 'Price goes above 140', '136.2', 140, 'above', 'paused')];
const MANY = [...TWO, watcher('w4', 'CRUDEOIL', 'Price goes above 6,000', '5962', 6000, 'above'), watcher('w5', 'TCS', 'Volume is twice its 20-day average', '1.4', null, null), watcher('w6', 'INFY', 'Price goes above 1,950', '1893.4', 1950, 'above')];

const LONG = ['Where’s support on Reliance?', 'And resistance?', 'Show Reliance, last 3 months', 'What’s RSI saying?', 'Compare it with TCS', 'Which of the two held better last week?', 'Back to Reliance. Any gap still open?'];

const GATED: Record<string, { auth: ShellAuth } & Pick<ChatShellProps, 'gate' | 'composerPlaceholder' | 'pausedWatchers'>> = {
  ended: { auth: 'ended', pausedWatchers: 2, composerPlaceholder: 'Reconnect Kite to ask', gate: { text: 'Kite session ended at 6:00. Reconnect to ask.', action: 'Reconnect Kite', onAction: () => {} } },
  failed: { auth: 'ended', pausedWatchers: 2, composerPlaceholder: 'Reconnect Kite to ask', gate: { text: 'Kite login didn’t finish. Nothing changed.', action: 'Try again', onAction: () => {} } },
  waiting: { auth: 'ended', pausedWatchers: 2, composerPlaceholder: 'Reconnect Kite to ask', gate: { text: 'Finish logging in on Kite’s page.', action: '', onAction: () => {}, busy: { onCancel: () => {} } } },
  gate: { auth: 'delayed', composerPlaceholder: 'Connect Kite to start asking', gate: { text: 'Connect Kite to start asking. Read-only.', action: 'Connect Kite', onAction: () => {} } },
};
const TALK = new Set(['chat', 'busy', 'long', 'full', 'out']);

export function ChatLab({ state, theme }: { readonly state: string; readonly theme?: 'light' | 'dark' }) {
  const gated = GATED[state];
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState(state === 'nochats' ? [] : SESSIONS);
  const [current, setCurrent] = useState<string | null>(null);
  const [asked, setAsked] = useState<string[]>(TALK.has(state) ? LONG : []);
  const [busy, setBusy] = useState(state === 'busy');
  const [view, setView] = useState<'chat' | 'watchers'>(state === 'watchers' ? 'watchers' : 'chat');
  const [source, setSource] = useState<PriceSource>(state === 'delayed' ? 'delayed' : gated ? 'off' : 'realtime');
  useEffect(() => {
    applyTheme(theme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    setReady(true);
  }, [theme]);
  if (!ready) return null;

  const fresh = () => {
    setAsked([]);
    setCurrent(null);
    setView('chat');
  };
  const ask = (text: string) => {
    if (!current) {
      const id = `n${Date.now()}`;
      setSessions((all) => [{ id, title: text.slice(0, 48), updatedAt: new Date().toISOString() }, ...all]);
      setCurrent(id);
    }
    setAsked((all) => [...all, text]);
    setBusy(true);
    window.setTimeout(() => setBusy(false), 4000);
  };
  return (
    <ChatShell
      accountInitial="Y"
      auth={gated?.auth ?? (source === 'delayed' ? 'delayed' : 'kite')}
      busy={busy}
      carry={state === 'carry' ? { text: 'You were looking at Reliance support near 2,912 and 2,861.', onDismiss: () => {} } : null}
      composerGate={gated ? 'off' : undefined}
      composerPlaceholder={gated?.composerPlaceholder}
      connectedStrip={state === 'strip' ? { text: 'Kite connected until 6:00 AM', sub: '15h 28m left · read-only' } : null}
      creditsLeft={state === 'out' ? 0 : 64}
      currentId={current}
      empty={!asked.length}
      gate={gated?.gate}
      limits={{ credits: state === 'out' ? 'out' : null, chat: state === 'long' ? 'long' : state === 'full' ? 'full' : null, resetsOn: '2026-12-01', onPlans: () => toast('Opens Settings'), onNewChat: fresh, onCarry: fresh }}
      onAccount={() => toast('Settings is a later stage')}
      onAsk={ask}
      onConnectKite={() => toast('Opens the Connect Kite pop-up')}
      onDeleteChat={(id) => setSessions((all) => all.filter((s) => s.id !== id))}
      onDisconnectKite={() => setSource('delayed')}
      onGateTap={() => toast('Opens the Connect Kite pop-up')}
      onHelp={() => toast('Replays the tour')}
      onNewChat={fresh}
      onOpenChat={(id) => {
        setCurrent(id);
        setAsked([sessions.find((s) => s.id === id)?.title ?? '']);
        setView('chat');
      }}
      onOpenWatcher={() => setView('watchers')}
      onRenameChat={(id, title) => setSessions((all) => all.map((s) => (s.id === id ? { ...s, title } : s)))}
      onShareChat={(id) => toast(`Copies “${sessions.find((s) => s.id === id)?.title}”`)}
      onSignOut={() => toast('Signs out')}
      onSource={setSource}
      onStop={() => setBusy(false)}
      onWatchers={() => setView('watchers')}
      pausedWatchers={gated?.pausedWatchers}
      sessions={sessions}
      source={source}
      title={sessions.find((s) => s.id === current)?.title ?? 'Where’s support on Reliance?'}
      view={view}
      watcherList={state === 'nowatch' || gated?.pausedWatchers ? [] : state === 'many' ? MANY : TWO}
      watchers={<div className="col setp"><h2 className="st-h">Watchers</h2><p>This page is a later stage.</p></div>}
    >
      {asked.map((q, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: sample thread, only grows
        <div key={i} style={{ display: 'contents' }}>
          <div className="turn u">
            <div className="msg me">{q}</div>
          </div>
          {i < asked.length - 1 || !busy ? (
            <div className="turn a">
              <div className="ai">
                <p>Sample reply. Answers are the next stage.</p>
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </ChatShell>
  );
}
