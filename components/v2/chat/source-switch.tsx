'use client';

import { type KeyboardEvent, useRef } from 'react';
import type { DataSource } from '@/lib/client/threads-api';

/**
 * Where a chat's market data comes from: the user's Kite session (real time)
 * or /markets' own NSE feed (15 minutes behind, no login). Picked on the
 * new-chat composer and fixed at the first message, so a chat never mixes the
 * two. `SourceSwitch` is the picker (a radio group whose knob slides between
 * the options); `SourceTag` is the same face, read-only, on an existing chat.
 */

export const SOURCE_COPY: Record<DataSource, { label: string; tag: string; title: string; answerLabel: string; eyebrow: string }> = {
  kite: {
    label: 'Kite',
    tag: 'LIVE',
    title: 'Kite: your Zerodha account, real time',
    answerLabel: 'Through Kite',
    eyebrow: 'NSE · MCX · Through Kite',
  },
  nse: {
    label: 'NSE',
    tag: '15M',
    title: 'NSE data: stocks, indices and futures, 15 minutes behind. No login.',
    answerLabel: '15 min delayed',
    eyebrow: 'NSE · Indices · Futures · 15 minutes behind',
  },
};

const ORDER: readonly DataSource[] = ['kite', 'nse'];

export function SourceSwitch({
  value,
  onChange,
  disabled,
}: {
  readonly value: DataSource;
  readonly onChange: (next: DataSource) => void;
  readonly disabled?: boolean;
}) {
  const buttons = useRef<Partial<Record<DataSource, HTMLButtonElement | null>>>({});
  const move = (next: DataSource) => {
    if (next === value) return;
    onChange(next);
    buttons.current[next]?.focus();
  };
  // Radio-group keys: the arrows move the choice (and the focus) between the two options.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    move(ORDER[(ORDER.indexOf(value) + 1) % ORDER.length]);
  };
  return (
    <div
      aria-label="Data for this chat"
      className="dsw"
      data-src={value}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
      role="radiogroup"
    >
      <i aria-hidden className="dsw-knob" />
      {ORDER.map((s) => (
        <button
          aria-checked={value === s}
          className="dsw-o"
          data-o={s}
          disabled={disabled}
          key={s}
          onClick={() => move(s)}
          ref={(el) => {
            buttons.current[s] = el;
          }}
          role="radio"
          tabIndex={value === s ? 0 : -1}
          title={SOURCE_COPY[s].title}
          type="button"
        >
          <i aria-hidden className="dsw-dot" />
          {SOURCE_COPY[s].label}
          <small>{SOURCE_COPY[s].tag}</small>
        </button>
      ))}
    </div>
  );
}

export function SourceTag({ value, onTap }: { readonly value: DataSource; readonly onTap?: () => void }) {
  return (
    <button
      aria-label={`Data: ${SOURCE_COPY[value].title}. Start a new chat to switch.`}
      className="dtag"
      data-src={value}
      onClick={(e) => {
        e.stopPropagation();
        onTap?.();
      }}
      title={`${SOURCE_COPY[value].title}. Start a new chat to switch.`}
      type="button"
    >
      <i aria-hidden className="dsw-dot" />
      {SOURCE_COPY[value].label}
      <small>{SOURCE_COPY[value].tag}</small>
    </button>
  );
}
