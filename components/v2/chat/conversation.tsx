'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEveAgent, type EveMessage } from 'eve/react';
import { authHeaders } from '@/lib/client/settings';
import type { ApiMessage } from '@/lib/client/threads-api';
import { STREAM_DROPPED, type AnswerModel, buildAnswer } from '@/lib/v2/answer-model';
import { callTimes, liveAnswer, storedAnswer } from '@/lib/v2/answer-parts';
import { AnswerMessage, UserMessage } from './answer';
import { ChatShell, type ChatShellProps } from './chat-shell';
import { ChatShell as NewChatShell, type ShellExtras } from '@/components/v3/chat/chat-shell';
import type { ComposerHandle } from './composer';
import { toast } from './toast';
import { QuestionCard } from './question-card';
import { WatcherConfirmCard } from './watcher-card';
import { useWatchThis } from './use-watch-this';
import type { WatcherCard } from '@/lib/v2/answer-model';
import type { TradeContext } from '@/lib/v2/trade';

/**
 * One conversation on the v2 shell: the persisted history (from our DB)
 * followed by the live eve session, every assistant turn reduced to the
 * answer model the run renders. Mounted keyed by thread — a resumed thread
 * passes `session` so the hook attaches after the history it already shows.
 * All eve traffic goes through the app proxy (`host: "/api"`), which owns
 * the MCP grant and continuation tokens.
 */

/**
 * The browser lost the event stream mid-turn: Chrome reports it as a TypeError "network error", Safari as
 * "Load failed", Firefox as "NetworkError…". eve's own reconnect only recognises abort/disconnect/socket
 * wording, so these surface as a turn error and the hook forgets the session — while the server keeps
 * answering under the same thread. A send the server refused (ClientError with an HTTP status) is NOT a drop.
 */
function isDroppedStream(e: Error): boolean {
  if (typeof (e as { status?: unknown }).status === 'number') return false;
  return e.name === 'TypeError' || /network ?error|load failed|failed to fetch|abort|cancel|disconnect|premature|socket|terminated|reset/i.test(e.message);
}

type ShellPassthrough = Omit<
  ChatShellProps,
  'busy' | 'empty' | 'title' | 'children' | 'onAsk' | 'onStop' | 'dockRef' | 'heroRef' | 'pulseKey' | 'onShare'
>;

export function Conversation({
  history,
  session,
  title,
  onSessionCreated,
  onSent,
  onTurnSettled,
  onKiteExpired,
  queued,
  onQueuedSent,
  afterThread,
  loading,
  remoteBusy,
  chatKey,
  email,
  onOpenWatchers,
  prefillText,
  onPrefilled,
  onTrade,
  onStreamDropped,
  extras,
  ...shell
}: ShellPassthrough & {
  /** Set by the preview of the new design (/lab/chat-live): the conversation is drawn in the new shell. */
  readonly extras?: ShellExtras;
  /**
   * The live stream broke while the turn is still running server-side: the app opens the turn's thread
   * (found by this draft's `chatKey`, or the open thread) and follows its stored history, as it does for
   * a chat opened mid-turn, instead of sending again. Resolves false when no thread exists for the turn
   * (the send itself never reached the server) — then Try again keeps its old meaning.
   */
  readonly onStreamDropped?: () => Promise<boolean>;
  /** Put into the box once on mount (Fix it in chat, Watch again). */
  readonly prefillText?: string;
  readonly onPrefilled?: () => void;
  readonly onTrade?: (context: TradeContext) => void;
  /** The signed-in email (watcher alerts go there). */
  readonly email?: string;
  readonly onOpenWatchers?: () => void;
  readonly history: ApiMessage[];
  readonly session?: { sessionId: string; streamIndex: number };
  readonly title: string | null;
  readonly onSessionCreated?: (eveSessionId: string) => void;
  /** A question was just sent from this conversation (before the server has answered anything). */
  readonly onSent?: (text: string) => void;
  readonly onTurnSettled?: () => void;
  readonly onKiteExpired?: () => void;
  /** A question saved behind the Kite gate: sent once, as soon as the box is open. */
  readonly queued?: { text: string; n: number } | null;
  readonly onQueuedSent?: () => void;
  /** Rendered after the messages (the "Kite connected at …" line). */
  readonly afterThread?: ReactNode;
  /** The thread's history is still being fetched: show its skeleton, not the empty hero. */
  readonly loading?: boolean;
  /** A turn is running for this thread in the background (the app polls its history meanwhile). */
  readonly remoteBusy?: boolean;
  /** A new draft's key, sent as `x-chat-key` so its thread row can be matched back to it. */
  readonly chatKey?: string;
}) {
  // The hook's `session` snapshot only catches up once the stream settles, which can be a whole turn
  // later; onSessionChange fires the moment the id exists, so the sidebar can list the chat at once.
  const announced = useRef(false);
  const onCreated = useRef(onSessionCreated);
  onCreated.current = onSessionCreated;
  const resumed = Boolean(session);
  const chatKeyRef = useRef(chatKey);
  chatKeyRef.current = chatKey;
  const onDropped = useRef(onStreamDropped);
  onDropped.current = onStreamDropped;
  const agent = useEveAgent({
    host: '/api',
    headers: () => ({ ...authHeaders(), ...(chatKeyRef.current ? { 'x-chat-key': chatKeyRef.current } : {}) }),
    maxReconnectAttempts: 20,
    onError: (error) => console.warn('[markets] stream error:', error),
    onSessionChange: (s) => {
      if (!resumed && s.sessionId && !announced.current) {
        announced.current = true;
        onCreated.current?.(s.sessionId);
      }
    },
    initialSession: session ? { sessionId: session.sessionId, continuationToken: 'proxy-managed', streamIndex: session.streamIndex } : undefined,
  });
  const busy = agent.status === 'submitted' || agent.status === 'streaming';
  // A dropped stream is not a failed answer: the turn goes on under its thread, so the chat is handed back
  // to that thread (once per error) and the footer offers to reopen it rather than to ask again — asking
  // again would start a second chat with the same title while the first still answers. (The hook cannot
  // tell us the session id mid-turn — it reports it only once the turn settles — so the app finds the
  // thread by this draft's chat key instead.)
  const [droppedError, setDroppedError] = useState<Error | null>(null);
  const dropped = Boolean(agent.error && agent.error === droppedError);
  const droppedFor = useRef<Error | null>(null);
  useEffect(() => {
    const err = agent.error;
    if (!err || droppedFor.current === err || !isDroppedStream(err) || !onDropped.current) return;
    droppedFor.current = err;
    void onDropped.current().then((handed) => {
      if (handed) setDroppedError(err);
    });
  }, [agent.error]);
  const [pulseKey, setPulseKey] = useState(0);
  const [stoppedIds, setStoppedIds] = useState<Set<string>>(() => new Set());
  const dock = useRef<ComposerHandle>(null);
  const hero = useRef<ComposerHandle>(null);

  // Belt and braces: if the callback never fired (older eve), the snapshot still announces the session.
  const liveSessionId = agent.session?.sessionId;
  useEffect(() => {
    if (!resumed && liveSessionId && !announced.current) {
      announced.current = true;
      onCreated.current?.(liveSessionId);
    }
  }, [resumed, liveSessionId]);

  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) onTurnSettled?.();
    wasBusy.current = busy;
  }, [busy, onTurnSettled]);

  // The question shows the instant it is sent (the stream's `message.received` can be seconds away
  // on a cold function), and the answer slot shows "Making a plan…" until the first event lands.
  const [pending, setPending] = useState<string | null>(null);
  const ask = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t || busy) return;
      setPulseKey((k) => k + 1);
      setPending(t);
      onSent?.(t);
      void agent.send({ message: t });
    },
    [agent, busy, onSent],
  );
  const liveUserTexts = (agent.data.messages as readonly EveMessage[]).filter((m) => m.role === 'user').map((m) => m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('').trim());
  const pendingShown = pending !== null && !liveUserTexts.includes(pending);
  useEffect(() => {
    if (pending !== null && (liveUserTexts.includes(pending) || agent.status === 'error')) setPending(null);
  }, [pending, liveUserTexts, agent.status]);

  const sentQueued = useRef<number | null>(null);
  useEffect(() => {
    if (!queued || busy || shell.composerGate || sentQueued.current === queued.n) return;
    sentQueued.current = queued.n;
    ask(queued.text);
    onQueuedSent?.();
  }, [queued, busy, shell.composerGate, ask, onQueuedSent]);

  const stop = useCallback(() => {
    const last = agent.data.messages[agent.data.messages.length - 1];
    if (last?.role === 'assistant') setStoppedIds((prev) => new Set(prev).add(last.id));
    agent.stop();
  }, [agent]);

  // Live assistant turns → answer models (the stream clock gives per-call timings).
  const times = useMemo(() => callTimes(agent.events), [agent.events]);
  const live = agent.data.messages;
  const lastId = live[live.length - 1]?.id;
  const models = useMemo(() => {
    const out = new Map<string, AnswerModel>();
    for (const m of live as readonly EveMessage[]) {
      if (m.role !== 'assistant') continue;
      const streaming = m.id === lastId && busy;
      const stopped = stoppedIds.has(m.id) || (!streaming && m.metadata?.status === 'streaming');
      const error = m.id === lastId && agent.error ? (dropped ? STREAM_DROPPED : agent.error.message) : m.metadata?.status === 'failed' ? 'The answer failed.' : undefined;
      out.set(m.id, liveAnswer(m, { streaming, stopped: stopped && !error, error, times }));
    }
    return out;
  }, [live, lastId, busy, stoppedIds, agent.error, dropped, times]);

  // A tool said the Zerodha session is over: tell the app once per answer.
  const expiredSeen = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const [id, m] of models) {
      if (m.kiteExpired && !expiredSeen.current.has(id)) {
        expiredSeen.current.add(id);
        onKiteExpired?.();
      }
    }
  }, [models, onKiteExpired]);

  const lastHistoryId = history[history.length - 1]?.id;
  const storedModels = useMemo(
    () => history.filter((m) => m.role === 'assistant').map((m) => [m.id, storedAnswer(m.content, m.parts, m.createdAt, { inProgress: Boolean(remoteBusy) && m.id === lastHistoryId })] as const),
    [history, remoteBusy, lastHistoryId],
  );
  const empty = history.length === 0 && live.length === 0 && !pendingShown && !loading;

  const lastQuestion = [...live].reverse().find((m) => m.role === 'user')?.parts.find((p) => p.type === 'text')?.text ?? [...history].reverse().find((m) => m.role === 'user')?.content ?? '';
  // Try again re-sends — except after a dropped stream, where it reopens the thread the turn is still running in.
  const retry = () => {
    if (dropped && onDropped.current) void onDropped.current();
    else ask(lastQuestion);
  };

  const share = async () => {
    const lines: string[] = [];
    for (const m of history) lines.push(`${m.role === 'user' ? 'You' : '/markets'}: ${m.content}`);
    for (const m of live) lines.push(`${m.role === 'user' ? 'You' : '/markets'}: ${m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('')}`);
    await navigator.clipboard.writeText(lines.join('\n\n'));
  };

  // --- Watch this (run.js watchFrom): level guesses above the box, the prompt written for you ---
  const watchThis = useWatchThis(dock, busy);
  const { prefill, watchFrom } = watchThis;
  const watchPanel = watchThis.panel;
  const askAndCloseWatch = (text: string) => {
    watchThis.close();
    ask(text);
  };

  // --- the watcher confirm card: Start = approve the parked create_watcher, Change it = reject + edit ---
  const respond = (card: WatcherCard, optionId: string | undefined) => {
    if (!card.approval || !optionId) return;
    void agent.send({ inputResponses: [{ requestId: card.approval.requestId, optionId }] });
  };
  const startWatcher = (card: WatcherCard) => {
    respond(card, card.approval?.approveId);
    toast('Watcher started. It keeps running after you close this chat.');
  };
  const changeWatcher = (card: WatcherCard, question: string) => {
    respond(card, card.approval?.rejectId);
    prefill(question, (question.match(/\d[\d,]*/) ?? [''])[0] || undefined);
  };
  const cardFor = (model: AnswerModel, question: string) =>
    model.watcher ? (
      <WatcherConfirmCard
        card={model.watcher}
        disabled={busy}
        email={email}
        onChange={changeWatcher}
        onOpenWatchers={() => onOpenWatchers?.()}
        onStart={startWatcher}
        onTrade={() => onTrade?.({ symbol: model.watcher!.symbol, exchange: model.watcher!.market, from: 'watcher', label: model.watcher!.label, rule: model.watcher!.label })}
        question={question}
      />
    ) : undefined;
  // The analyst's question stays open only while it is the last thing in the thread and nothing is
  // running: the user's reply (a chip's label, or typed) becomes the next bubble and answers it.
  const questionFor = (model: AnswerModel, isLast: boolean) =>
    model.question ? (
      <QuestionCard
        answered={!isLast || busy || Boolean(remoteBusy)}
        disabled={busy}
        onAnswer={askAndCloseWatch}
        question={model.question}
      />
    ) : undefined;
  const questionBefore = (i: number, list: { role: string; text: string }[]) => [...list.slice(0, i)].reverse().find((x) => x.role === 'user')?.text ?? '';
  const flat = [
    ...history.map((m) => ({ role: m.role, text: m.content })),
    ...live.map((m) => ({ role: m.role, text: m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('') })),
  ];

  const prefilled = useRef(false);
  useEffect(() => {
    if (!prefillText || prefilled.current) return;
    const t = window.setTimeout(() => {
      prefilled.current = true;
      (empty ? hero : dock).current?.setValue(prefillText, { start: prefillText.length, end: prefillText.length });
      onPrefilled?.();
    }, 60);
    return () => window.clearTimeout(t);
  }, [prefillText, empty, onPrefilled]);

  const shownTitle = title ?? (lastQuestion ? lastQuestion.slice(0, 52) : '');
  const userText = (m: EveMessage) => m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');
  let index = 0;

  const frame = { ...shell, busy, dockAbove: watchPanel, dockRef: dock, empty, heroRef: hero, onAsk: askAndCloseWatch, onShare: share, onStop: stop, pulseKey, title: shownTitle };
  const thread = (
    <>
      {loading ? (
        <>
          {title ? <UserMessage index={index++} text={title} /> : null}
          <div className="msg a is-loading" data-i={index++}>
            <div className="st">Loading the conversation…</div>
          </div>
        </>
      ) : null}
      {history.map((m) => {
        const i = index++;
        if (m.role === 'user') return <UserMessage index={i} key={m.id} text={m.content} />;
        const model = storedModels.find(([id]) => id === m.id)?.[1];
        return model ? (
          <AnswerMessage
            afterFirstParagraph={cardFor(model, questionBefore(i, flat))}
            afterText={questionFor(model, m.id === lastHistoryId && live.length === 0 && !pendingShown)}
            statusText={model.question && m.id === lastHistoryId && live.length === 0 && !pendingShown && !remoteBusy ? 'Waiting for your answer' : undefined}
            index={i}
            key={m.id}
            model={model}
            onEditQuestion={() => dock.current?.setValue(lastQuestion)}
            onFollowup={askAndCloseWatch}
            onReconnect={shell.onConnectKite}
            onRetry={retry}
            onTrade={(symbol) => onTrade?.({ symbol, from: 'answer', label: questionBefore(i, flat) })}
            onWatch={(sym) => watchFrom(model, sym)}
          />
        ) : null;
      })}
      {live.map((m) => {
        const i = index++;
        if (m.role === 'user') return <UserMessage index={i} key={m.id} text={userText(m)} />;
        const model = models.get(m.id);
        return model ? (
          <AnswerMessage
            afterFirstParagraph={cardFor(model, questionBefore(i, flat))}
            afterText={questionFor(model, m.id === lastId && !pendingShown)}
            statusText={model.question && m.id === lastId && !pendingShown && !busy ? 'Waiting for your answer' : undefined}
            index={i}
            key={m.id}
            model={model}
            onEditQuestion={() => dock.current?.setValue(lastQuestion)}
            onFollowup={askAndCloseWatch}
            onReconnect={shell.onConnectKite}
            onRetry={retry}
            onTrade={(symbol) => onTrade?.({ symbol, from: 'answer', label: questionBefore(i, flat) })}
            onWatch={(sym) => watchFrom(model, sym)}
          />
        ) : null;
      })}
      {pendingShown ? <UserMessage index={index++} key="pending-user" text={pending ?? ''} /> : null}
      {(pendingShown || (busy && live.length > 0 && live[live.length - 1]?.role === 'user') || (remoteBusy && live.length === 0 && history[history.length - 1]?.role === 'user')) && !agent.error ? (
        <AnswerMessage
          index={index++}
          key="pending-answer"
          model={buildAnswer({ text: '', tools: [], streaming: true })}
          onEditQuestion={() => {}}
          onFollowup={askAndCloseWatch}
          onReconnect={shell.onConnectKite}
          onRetry={() => {}}
          onTrade={() => {}}
          onWatch={() => {}}
        />
      ) : null}
      {/* A send the server refused (402 credits, 409 full / out of sync, 5xx) has no assistant message to carry
          the error, so it gets its own line — otherwise the question just sits there unanswered. */}
      {agent.error && !busy && live.length > 0 && live[live.length - 1]?.role === 'user' ? (
        <AnswerMessage
          index={index++}
          key="send-error"
          model={buildAnswer({ text: '', tools: [], streaming: false, error: dropped ? STREAM_DROPPED : agent.error.message })}
          onEditQuestion={() => dock.current?.setValue(lastQuestion)}
          onFollowup={askAndCloseWatch}
          onReconnect={shell.onConnectKite}
          onRetry={retry}
          onTrade={() => {}}
          onWatch={() => {}}
        />
      ) : null}
      {afterThread}
    </>
  );
  return extras ? (
    <NewChatShell {...frame} {...extras}>
      {thread}
    </NewChatShell>
  ) : (
    <ChatShell {...frame}>{thread}</ChatShell>
  );
}
