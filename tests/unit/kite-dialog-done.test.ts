// @vitest-environment jsdom
/**
 * Regression: the Done screen of the Connect Kite dialog must hand over after DONE_CLOSE_MS
 * even when the parent re-renders more often than that (chat-app re-renders every 2.5 s while a
 * thread is busy, and passes a new onDone each time). Seen live 2026-12-01: the dialog stuck on
 * "Opening chat." until a manual refresh.
 */
import { act, createElement, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { KiteDialog } from '@/components/v2/chat/kite-dialog';

const noop = () => {};

function Parent({ onDone, every }: { readonly onDone: () => void; readonly every: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setN((v) => v + 1), every);
    return () => window.clearInterval(t);
  }, [every]);
  // A fresh callback on every render, as chat-app's onDialogDone is (it closes over `kite`, a new object per render).
  const handler = () => onDone();
  return createElement(KiteDialog, {
    kiteUntil: null, mode: 'done', open: true, pendingQuestion: '', secondsLeft: 300,
    onStart: noop, onFaq: noop, onBack: noop, onCancel: noop, onReportBlocked: noop, onNotNow: noop, onClose: noop,
    onDone: handler, onHelp: noop,
    // keep n referenced so the re-render is real
    key: n % 1 === 0 ? 'k' : 'k',
  });
}

describe('Connect Kite dialog, Done screen', () => {
  it('still hands over when the parent re-renders faster than the 2.4 s hold', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    const onDone = vi.fn();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(createElement(Parent, { onDone, every: 1000 })); });
    for (let i = 0; i < 8; i++) await act(async () => { vi.advanceTimersByTime(1000); });
    expect(onDone).toHaveBeenCalled();
    await act(async () => { root.unmount(); });
    vi.useRealTimers();
  });
});
