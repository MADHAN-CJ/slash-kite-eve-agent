'use client';

import type { W8 } from '@/lib/v2/watcher-view';
import { pillText, running, tickerItem, tickerLoop } from '@/lib/v3/watch-line';

export type PriceSource = 'realtime' | 'delayed' | 'off';
export const SOURCE_LABEL: Record<PriceSource, string> = { realtime: 'Real time', delayed: '15 min delayed', off: 'Kite not connected' };

/** The strip above the chat: every running watcher with the value its last check read. */
export function Ticker({ watchers, paused = 0, source, onOpen }: { readonly watchers: readonly W8[]; /** Paused because the Kite session ended. */ readonly paused?: number; readonly source: PriceSource; readonly onOpen: (id: string) => void }) {
  const { half, seconds } = tickerLoop(running(watchers).map(tickerItem));
  // The second half only keeps the loop seamless; it is not read out twice.
  const items = [...half, ...half];
  return (
    <section aria-label="Your watchers" className="tkr">
      <span className={source === 'realtime' ? 'tkr-l' : 'tkr-l off'}>
        <i />
        <b>{SOURCE_LABEL[source]}</b>
      </span>
      <div className="tkr-v">
        <div className={half.length ? 'tkr-t' : 'tkr-t still'} style={half.length ? { animationDuration: `${seconds}s` } : undefined}>
          {half.length ? (
            items.map((w, i) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the pills and the Watchers page open the same watcher from the keyboard
              // biome-ignore lint/a11y/noStaticElementInteractions: a moving strip should not take focus
              // biome-ignore lint/suspicious/noArrayIndexKey: the same watcher repeats
              <span aria-hidden={i >= half.length || undefined} className="tk-i" data-wopen={w.id} key={`${w.id}:${i}`} onClick={() => onOpen(w.id)}>
                <b>{w.name}</b>
                <em>{w.value}</em>
                <u>{w.note}</u>
              </span>
            ))
          ) : (
            <span className="tk-i">
              <b>{paused ? `${paused} watcher${paused > 1 ? 's' : ''} paused` : 'No alerts on'}</b>
              <em>{paused ? `Reconnect Kite to run ${paused > 1 ? 'them' : 'it'} again` : 'Ask in chat to watch a price'}</em>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** "3 alerts on" and the first three rules, over the box on a new chat. */
export function WatchPills({ watchers, onOpen }: { readonly watchers: readonly W8[]; readonly onOpen: (id: string | null) => void }) {
  const on = running(watchers);
  if (!on.length) return null;
  return (
    <div className="wrow" id="wrow">
      <span className="wl">
        <i />
        {on.length} alert{on.length > 1 ? 's' : ''} on
      </span>
      {on.slice(0, 3).map((w) => (
        <button className="wch" key={w.id} onClick={() => onOpen(w.id)} title={w.rule} type="button">
          <i />
          <span className="wch-t">{pillText(w)}</span>
        </button>
      ))}
      {on.length > 3 ? (
        <button aria-label="All watchers" className="wch more" onClick={() => onOpen(null)} type="button">
          +{on.length - 3}
        </button>
      ) : null}
    </div>
  );
}
