'use client';

import { type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { ComposerGate } from '@/components/v2/chat/chat-shell';
import type { ComposerHandle } from '@/components/v2/chat/composer';
import { ASKS, insertStock, matchStocks, mentionAt, nextBlank } from '@/lib/v3/composer-text';
import { Icon, KiteLogo } from './icon';
import { type PriceSource, SOURCE_LABEL } from './ticker';
import { useDismiss } from './use-dismiss';

/**
 * The message box (markets-hero chat-app `#field`): ready-made asks behind the
 * plus, an @ stock list, how fresh prices should be, and send / stop. There is
 * one box; the shell moves it from the middle of the screen to the bottom.
 */

export const PLACEHOLDER = 'Ask about a level, an indicator or a stock';
const MAX_HEIGHT = 160;

type Menu = { kind: 'asks' } | { kind: 'prices' } | { kind: 'stocks'; query: string };

export function Composer({
  busy,
  gate,
  placeholder = PLACEHOLDER,
  initialValue = '',
  source,
  onSource,
  handle,
  onGateTap,
  onSend,
  onStop,
}: {
  readonly busy: boolean;
  /** Kite is needed and not there: the box is greyed out and a tap starts the login. */
  readonly gate?: ComposerGate;
  readonly placeholder?: string;
  readonly initialValue?: string;
  readonly source: PriceSource;
  /** Present once the chat can use either kind of price; without it there is nothing to choose. */
  readonly onSource?: (source: 'realtime' | 'delayed') => void;
  readonly handle?: Ref<ComposerHandle>;
  readonly onGateTap?: () => void;
  /** Returns false when the text was not taken, so it stays in the box. */
  readonly onSend: (text: string) => boolean;
  readonly onStop: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  /** Bumped when text is put in from outside, so the caret is placed even if the text is the same. */
  const [placed, setPlaced] = useState(0);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [left, setLeft] = useState(8);
  const field = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const prices = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const selection = useRef<[number, number] | null>(null);
  const opener = menu?.kind === 'prices' ? prices : menu?.kind === 'stocks' ? box : plus;
  const close = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, pop, close, opener);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the height follows the text
  useLayoutEffect(() => {
    const t = box.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${Math.min(t.scrollHeight, MAX_HEIGHT)}px`;
    if (selection.current) {
      t.focus({ preventScroll: true });
      t.setSelectionRange(...selection.current);
      selection.current = null;
    }
  }, [value, placed]);
  useEffect(() => {
    const again = () => {
      const t = box.current;
      if (!t) return;
      t.style.height = 'auto';
      t.style.height = `${Math.min(t.scrollHeight, MAX_HEIGHT)}px`;
    };
    void document.fonts?.ready.then(again);
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, []);

  const put = useCallback((text: string, select?: [number, number]) => {
    selection.current = select ?? [text.length, text.length];
    setValue(text);
    setPlaced((n) => n + 1);
  }, []);
  useImperativeHandle(handle, () => ({
    focus: () => box.current?.focus({ preventScroll: true }),
    setValue: (text, select) => put(text, select ? [select.start, select.end] : undefined),
  }));

  const open = (next: Menu, at: HTMLElement | null) => {
    if (field.current && at) setLeft(Math.max(8, at.getBoundingClientRect().left - field.current.getBoundingClientRect().left));
    setMenu(next);
  };
  const pickStock = (name: string) => {
    const next = insertStock(value, box.current?.selectionStart ?? value.length, name);
    close();
    put(next.text, [next.caret, next.caret]);
  };
  const send = () => {
    const text = value.trim();
    if (!text || busy || gate) return;
    if (onSend(text)) setValue('');
  };
  const stocks = menu?.kind === 'stocks' ? matchStocks(menu.query) : [];
  const check = <Icon className="ck" id="i-check" />;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the banner's button does the same from the keyboard
    // biome-ignore lint/a11y/noStaticElementInteractions: the whole box is a target only while it is closed
    <div className={gate ? 'field mo-off' : 'field'} id="field" onClick={() => gate && onGateTap?.()} ref={field}>
      <div className="pills" id="files" />
      <textarea
        aria-label="Message"
        disabled={Boolean(gate)}
        enterKeyHint="send"
        id="box"
        onChange={(e) => {
          setValue(e.target.value);
          const query = mentionAt(e.target.value, e.target.selectionStart);
          if (query !== null) open({ kind: 'stocks', query }, plus.current);
          else if (menu?.kind === 'stocks') close();
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Tab' && !e.shiftKey && value.includes('[')) {
            const range = nextBlank(value, e.currentTarget.selectionEnd) ?? nextBlank(value, 0);
            if (!range) return;
            e.preventDefault();
            e.currentTarget.setSelectionRange(...range);
            return;
          }
          if (e.key !== 'Enter' || e.shiftKey) return;
          if (stocks.length) {
            e.preventDefault();
            pickStock(stocks[0]);
            return;
          }
          // On a touch keyboard Enter is a new line; the button sends.
          if (!window.matchMedia('(hover:hover)').matches) return;
          e.preventDefault();
          send();
        }}
        placeholder={placeholder}
        ref={box}
        rows={1}
        value={value}
      />
      <div className="bar">
        <button
          aria-expanded={menu?.kind === 'asks'}
          aria-haspopup="menu"
          aria-label="Ready-made questions"
          className="btn ico ghost"
          disabled={Boolean(gate)}
          id="attach"
          onClick={(e) => (menu?.kind === 'asks' ? close() : open({ kind: 'asks' }, e.currentTarget))}
          ref={plus}
          type="button"
        >
          <Icon className="plus" id="i-plus" />
        </button>
        {onSource ? (
          <button
            aria-expanded={menu?.kind === 'prices'}
            aria-haspopup="menu"
            className="kp"
            disabled={Boolean(gate)}
            id="kp"
            onClick={(e) => (menu?.kind === 'prices' ? close() : open({ kind: 'prices' }, e.currentTarget))}
            ref={prices}
            title="Where prices come from"
            type="button"
          >
            <span className="kd">{source === 'realtime' ? <KiteLogo /> : <Icon id="s-clock" />}</span>
            <span>{SOURCE_LABEL[source]}</span>
            <Icon id="i-chev" />
          </button>
        ) : null}
        <span className="grow" />
        <button
          aria-label={busy ? 'Stop' : 'Send'}
          className={busy ? 'send stop' : 'send'}
          disabled={!busy && (Boolean(gate) || !value.trim())}
          id="send"
          onClick={busy ? onStop : send}
          type="button"
        >
          {busy ? (
            <svg aria-hidden="true" className="i" viewBox="0 0 24 24">
              <rect fill="currentColor" height="10" rx="2.5" stroke="none" width="10" x="7" y="7" />
            </svg>
          ) : (
            <Icon id="i-up2" />
          )}
        </button>
      </div>
      <div className={menu?.kind === 'prices' ? 'amenu cmenu wide' : 'amenu cmenu'} hidden={!menu} id="cmenu" ref={pop} role="menu" style={{ left }}>
        {menu?.kind === 'asks' ? (
          <>
            <div className="mh">
              <small>Ask something</small>
            </div>
            {ASKS.map((a) => (
              <button
                key={a.label}
                onClick={() => {
                  close();
                  put(a.text, nextBlank(a.text, 0) ?? undefined);
                }}
                role="menuitem"
                type="button"
              >
                <Icon id={a.icon} />
                {a.label}
              </button>
            ))}
          </>
        ) : menu?.kind === 'stocks' ? (
          stocks.length ? (
            stocks.map((s) => (
              // The box keeps the caret while a name is picked.
              <button key={s} onClick={() => pickStock(s)} onPointerDown={(e) => e.preventDefault()} role="menuitem" type="button">
                <Icon id="t-chart" />
                {s}
              </button>
            ))
          ) : (
            <div className="mh">
              <small>No match. Type the name in full.</small>
            </div>
          )
        ) : menu?.kind === 'prices' ? (
          <>
            <div className="mh row">
              <b>How fresh should prices be?</b>
            </div>
            <button
              className="opt"
              onClick={() => {
                close();
                onSource?.('realtime');
              }}
              role="menuitem"
              type="button"
            >
              <KiteLogo />
              <span>
                <b>Real time</b>
                <small>Through your Kite connection{source === 'realtime' ? '' : '. Connects now.'}</small>
              </span>
              {source === 'realtime' ? check : null}
            </button>
            <button
              className="opt"
              onClick={() => {
                close();
                onSource?.('delayed');
              }}
              role="menuitem"
              type="button"
            >
              <Icon id="s-clock" />
              <span>
                <b>15 min delayed</b>
                <small>NSE’s shared prices. No connection needed.</small>
              </span>
              {source === 'delayed' ? check : null}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
