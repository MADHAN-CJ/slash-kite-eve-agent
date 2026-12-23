'use client';

import { useEffect, useRef, useState } from 'react';
import type { ShellSession } from '@/components/v2/chat/chat-shell';
import { useFocusTrap } from '@/components/v2/chat/use-focus-trap';
import { Icon } from './icon';

const LIMIT = 12;

/** Search over your chats: the sidebar's magnifier, or Cmd/Ctrl K. Mounted only while open. */
export function SearchChats({ sessions, onClose, onOpen }: { readonly sessions: readonly ShellSession[]; readonly onClose: () => void; readonly onOpen: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useFocusTrap(root, true, 'input');
  const q = query.trim().toLowerCase();
  const hits = sessions.filter((s) => !q || s.title.toLowerCase().includes(q) || (s.searchText ?? '').toLowerCase().includes(q)).slice(0, LIMIT);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the highlighted row
  useEffect(() => {
    list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const pick = (id: string) => {
    onClose();
    onOpen(id);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the backdrop only closes
    <div className="find" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div aria-label="Search chats" aria-modal="true" className="find-b" ref={root} role="dialog">
        <div className="find-i">
          <Icon id="i-search" />
          <input
            aria-label="Search your chats"
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, Math.min(hits.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))));
              } else if (e.key === 'Enter' && hits[active]) {
                e.preventDefault();
                pick(hits[active].id);
              }
            }}
            placeholder="Search your chats"
            value={query}
          />
          <button aria-label="Close" className="btn ico ghost" onClick={onClose} type="button">
            <Icon id="i-x" />
          </button>
        </div>
        <div className="find-l" ref={list}>
          {hits.map((s, i) => (
            <button className={i === active ? 'on' : undefined} key={s.id} onClick={() => pick(s.id)} type="button">
              <span>{s.title}</span>
              <small>{new Date(s.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
            </button>
          ))}
          {hits.length ? null : <p>{sessions.length ? 'No chats match.' : 'No chats yet. Ask something to start one.'}</p>}
        </div>
      </div>
    </div>
  );
}
