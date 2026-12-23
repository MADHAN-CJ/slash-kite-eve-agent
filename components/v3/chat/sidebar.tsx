'use client';

import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setTheme, useTheme } from '@/lib/client/theme';
import { useFocusTrap } from '@/components/v2/chat/use-focus-trap';
import type { ShellAuth, ShellSession } from '@/components/v2/chat/chat-shell';
import { Icon } from './icon';
import { Logo } from './logo';
import { useDismiss } from './use-dismiss';

/** The left column: chats, watchers and the account row (markets-hero chat-app `aside.sb`). */

const RAIL_KEY = 'chat-rail';
const WIDTH_KEY = 'chat-sidebar-width';
const WIDTH = { min: 240, max: 480, start: 300 };
const RAIL_MS = 600;

const stored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the choice lasts for this page only
  }
};

/** Open or collapsed, remembered between visits. */
export function useRail() {
  const [rail, setRail] = useState(false);
  const [moving, setMoving] = useState(false);
  const timer = useRef(0);
  useLayoutEffect(() => {
    setRail(stored(RAIL_KEY) === '1');
    return () => window.clearTimeout(timer.current);
  }, []);
  const toggle = useCallback(() => {
    setMoving(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMoving(false), RAIL_MS);
    setRail((on) => {
      store(RAIL_KEY, on ? '0' : '1');
      return !on;
    });
  }, []);
  return { rail, moving, toggle };
}

/** The sidebar's width, set on `.app` as `--sbw`: drag the edge, arrow keys, double-click to reset. */
export function useSidebarWidth() {
  const [width, setWidth] = useState(WIDTH.start);
  const [dragging, setDragging] = useState(false);
  const latest = useRef(width);
  const apply = useCallback((w: number) => {
    latest.current = Math.max(WIDTH.min, Math.min(WIDTH.max, Math.round(w)));
    setWidth(latest.current);
  }, []);
  useLayoutEffect(() => {
    const saved = Number(stored(WIDTH_KEY));
    if (saved) apply(saved);
  }, [apply]);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    const edge = e.currentTarget;
    const x0 = e.clientX;
    const w0 = latest.current;
    edge.setPointerCapture(e.pointerId);
    setDragging(true);
    const move = (ev: globalThis.PointerEvent) => apply(w0 + ev.clientX - x0);
    const end = () => {
      edge.removeEventListener('pointermove', move);
      edge.removeEventListener('pointerup', end);
      edge.removeEventListener('pointercancel', end);
      setDragging(false);
      store(WIDTH_KEY, String(latest.current));
    };
    edge.addEventListener('pointermove', move);
    edge.addEventListener('pointerup', end);
    edge.addEventListener('pointercancel', end);
  };
  const handle = (
    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is the resize pattern
    <div
      aria-label="Resize sidebar"
      aria-orientation="vertical"
      aria-valuemax={WIDTH.max}
      aria-valuemin={WIDTH.min}
      aria-valuenow={width}
      className="sb-rs"
      onDoubleClick={() => {
        apply(WIDTH.start);
        store(WIDTH_KEY, null);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        apply(latest.current + (e.key === 'ArrowRight' ? 16 : -16));
        store(WIDTH_KEY, String(latest.current));
      }}
      onPointerDown={onPointerDown}
      role="separator"
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
    />
  );
  return { width, dragging, handle };
}

/** The small window behind Rename and Delete: Escape, the backdrop and the cross all cancel. */
function RowDialog({ heading, role = 'dialog', first, onCancel, children }: { readonly heading: string; readonly role?: 'dialog' | 'alertdialog'; /** What takes the caret. */ readonly first: string; readonly onCancel: () => void; readonly children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true, first);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onCancel]);
  return createPortal(
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and Cancel close it from the keyboard
    // biome-ignore lint/a11y/noStaticElementInteractions: the backdrop only closes
    <div className="cf" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div aria-labelledby="cft" aria-modal="true" className="cf-b" ref={box} role={role}>
        <div className="tk-h">
          <b id="cft">{heading}</b>
          <button aria-label="Close" className="btn ico ghost" onClick={onCancel} type="button">
            <Icon id="i-x" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function DeleteDialog({ title, onCancel, onDelete }: { readonly title: string; readonly onCancel: () => void; readonly onDelete: () => void }) {
  return (
    <RowDialog first=".tk-bt [data-no]" heading="Delete this chat?" onCancel={onCancel} role="alertdialog">
      <div className="tk-b">
        <p>
          <span className="cf-t">{title}</span>This will remove it from your recent chats. It can’t be undone.
        </p>
        <div className="tk-bt">
          <button className="btn" data-no onClick={onCancel} type="button">
            Cancel
          </button>
          <button className="cf-del" onClick={onDelete} type="button">
            Delete
          </button>
        </div>
      </div>
    </RowDialog>
  );
}

const TITLE_MAX = 80;

function RenameDialog({ title, onCancel, onRename }: { readonly title: string; readonly onCancel: () => void; readonly onRename: (title: string) => void }) {
  const [name, setName] = useState(title);
  const next = name.trim();
  return (
    <RowDialog first="input" heading="Rename this chat" onCancel={onCancel}>
      <form
        className="tk-b"
        onSubmit={(e) => {
          e.preventDefault();
          if (!next) return;
          if (next === title) onCancel();
          else onRename(next);
        }}
      >
        <input aria-label="Chat name" autoComplete="off" className="rn-i" maxLength={TITLE_MAX} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} value={name} />
        <div className="tk-bt">
          <button className="btn" onClick={onCancel} type="button">
            Cancel
          </button>
          <button className="btn pri" disabled={!next} type="submit">
            Save
          </button>
        </div>
      </form>
    </RowDialog>
  );
}

function ChatList({ sessions, currentId, onOpen, onDelete, onRename, onShare }: { readonly sessions: readonly ShellSession[]; readonly currentId: string | null; readonly onOpen: (id: string) => void; readonly onDelete: (id: string) => void; readonly onRename?: (id: string, title: string) => void; readonly onShare?: (id: string) => void }) {
  const [menu, setMenu] = useState<{ id: string; left: number; top: number } | null>(null);
  const [asking, setAsking] = useState<{ what: 'rename' | 'delete'; chat: ShellSession } | null>(null);
  const pop = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const close = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, pop, close, opener);

  useLayoutEffect(() => {
    const el = pop.current;
    if (!menu || !el) return;
    el.style.left = `${Math.min(menu.left, window.innerWidth - el.offsetWidth - 8)}px`;
    // Rows near the bottom open their menu upwards, so it is never cut off.
    if (menu.top + el.offsetHeight > window.innerHeight - 8) el.style.top = `${menu.top - el.offsetHeight - 40}px`;
    el.querySelector('button')?.focus();
  }, [menu]);

  const ask = (what: 'rename' | 'delete') => {
    const chat = sessions.find((s) => s.id === menu?.id);
    close();
    // Focus goes back to the three dots when the window closes, so it starts from there.
    opener.current?.focus();
    if (chat) setAsking({ what, chat });
  };
  const done = () => setAsking(null);

  return (
    <div className="sb-list" onScroll={close}>
      {sessions.map((s) => (
        <div className={menu?.id === s.id ? 'sb-row m' : 'sb-row'} key={s.id}>
          <button aria-current={s.id === currentId ? 'page' : undefined} className={s.id === currentId ? 'sb-item on' : 'sb-item'} onClick={() => onOpen(s.id)} type="button">
            {s.busy && s.id !== currentId ? <span aria-label="Still working" className="spn sb-busy" role="img" /> : null}
            <span className="t">{s.title}</span>
          </button>
          <button
            aria-expanded={menu?.id === s.id}
            aria-haspopup="menu"
            aria-label="Chat options"
            className="sb-more"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              opener.current = e.currentTarget;
              setMenu(menu?.id === s.id ? null : { id: s.id, left: r.left, top: r.bottom + 6 });
            }}
            type="button"
          >
            <Icon id="i-dots" />
          </button>
        </div>
      ))}
      {menu
        ? createPortal(
            <div className="rmenu" ref={pop} role="menu" style={{ left: menu.left, top: menu.top }}>
              {onRename ? (
                <button className="plain" onClick={() => ask('rename')} role="menuitem" type="button">
                  <Icon id="s-edit" />
                  Rename
                </button>
              ) : null}
              {onShare ? (
                <button
                  className="plain"
                  onClick={() => {
                    close();
                    onShare(menu.id);
                  }}
                  role="menuitem"
                  type="button"
                >
                  <Icon id="i-copy" />
                  Share
                </button>
              ) : null}
              <button onClick={() => ask('delete')} role="menuitem" type="button">
                <Icon id="i-trash" />
                Delete
              </button>
            </div>,
            document.body,
          )
        : null}
      {asking?.what === 'rename' ? (
        <RenameDialog
          onCancel={done}
          onRename={(title) => {
            onRename?.(asking.chat.id, title);
            done();
          }}
          title={asking.chat.title}
        />
      ) : null}
      {asking?.what === 'delete' ? (
        <DeleteDialog
          onCancel={done}
          onDelete={() => {
            onDelete(asking.chat.id);
            done();
          }}
          title={asking.chat.title}
        />
      ) : null}
    </div>
  );
}

export interface AccountRowProps {
  readonly auth: ShellAuth;
  readonly name?: string;
  readonly initial?: string;
  /** Percent of this month's credits left. */
  readonly creditsLeft: number;
  /** Replaces the default Kite line, e.g. when the session ended early. */
  readonly kiteLine?: string;
  readonly onConnectKite: () => void;
  readonly onDisconnectKite?: () => void;
  readonly onSettings: () => void;
  readonly onHelp?: () => void;
  readonly onSignOut?: () => void;
}

function AccountRow(p: AccountRowProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, menu, close, row);
  const on = p.auth === 'kite';
  const ended = p.auth === 'ended';
  const line = p.kiteLine ?? (on ? 'Kite connected · until 6:00 AM' : ended ? 'Kite ended at 6:00 AM' : 'Kite not connected');
  const short = p.kiteLine ?? (on ? 'Kite connected' : ended ? 'Kite ended' : 'Kite not connected');
  const dot = <span className={on ? 'dot' : 'dot off'} />;
  const item = (id: Parameters<typeof Icon>[0]['id'], label: ReactNode, action: () => void, note?: string) => (
    <button
      onClick={() => {
        close();
        action();
      }}
      role="menuitem"
      type="button"
    >
      <Icon id={id} />
      {label}
      {note ? <em>{note}</em> : null}
    </button>
  );
  const toggle = () => setOpen((o) => !o);
  const name = p.name ?? 'Your account';
  return (
    <div style={{ display: 'contents' }}>
      <div className="amenu" hidden={!open} id="amenu" ref={menu} role="menu">
        <div className="mh">
          <b>{name}</b>
          <small>
            {dot}
            {line}
          </small>
        </div>
        <hr />
        {on ? null : item('i-link', ended ? 'Reconnect Kite' : 'Connect Kite', p.onConnectKite, 'real-time data')}
        {item('i-gauge', 'Credits and usage', p.onSettings, `${p.creditsLeft}% left`)}
        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} role="menuitem" type="button">
          <Icon id={theme === 'dark' ? 'i-sun' : 'i-moon'} key={theme} />
          Theme<em>{theme === 'dark' ? 'Dark' : 'Light'}</em>
        </button>
        {item('i-settings', 'Settings', p.onSettings, 'Account page')}
        {on && p.onDisconnectKite ? item('i-unlink', 'Disconnect Kite', p.onDisconnectKite) : null}
        <hr />
        {p.onHelp ? item('i-help', 'Help', p.onHelp) : null}
        {p.onSignOut ? item('i-logout', 'Log out', p.onSignOut) : null}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: the design's own row; a button could not hold this layout */}
      <div
        aria-controls="amenu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="sb-foot"
        onClick={toggle}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          toggle();
        }}
        ref={row}
        role="button"
        tabIndex={0}
      >
        <span className={on ? 'av' : 'av off'} style={{ '--p': p.creditsLeft } as CSSProperties} title={`${p.creditsLeft}% of this month’s credits left`}>
          <svg aria-hidden="true" className="ring" viewBox="0 0 36 36">
            <circle className="t" cx="18" cy="18" r="16.5" />
            <circle className="p" cx="18" cy="18" pathLength="100" r="16.5" />
          </svg>
          {p.initial ?? 'Y'}
        </span>
        <span className="who">
          <b>{name}</b>
          <small>
            {dot}
            {short}
          </small>
        </span>
        <Icon id="i-chev" />
      </div>
    </div>
  );
}

export interface SidebarProps extends AccountRowProps {
  readonly rail: boolean;
  readonly moving: boolean;
  readonly onRail: () => void;
  readonly resizer: ReactNode;
  readonly sessions: readonly ShellSession[];
  readonly currentId: string | null;
  readonly view: 'chat' | 'watchers';
  readonly runningWatchers: number;
  readonly pausedWatchers: number;
  readonly onSearch: () => void;
  readonly onNewChat: () => void;
  readonly onWatchers: () => void;
  readonly onOpenChat: (id: string) => void;
  readonly onDeleteChat: (id: string) => void;
  readonly onRenameChat?: (id: string, title: string) => void;
  readonly onShareChat?: (id: string) => void;
}

export function Sidebar(p: SidebarProps) {
  const n = p.runningWatchers;
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the open button inside does the same from the keyboard
    <aside
      aria-label="Navigation"
      className={['sb', p.rail ? 'rail' : '', p.moving ? 'anim' : ''].filter(Boolean).join(' ')}
      id="sb"
      // Collapsed: a click on the empty part opens it again.
      onClick={(e) => {
        if (p.rail && e.currentTarget.contains(e.target as Node) && !(e.target as HTMLElement).closest('button,a,.sb-foot,.amenu')) p.onRail();
      }}
    >
      <div className="sb-top">
        <Logo />
        <button aria-label="Search" className="btn ghost ico" onClick={p.onSearch} type="button">
          <Icon id="i-search" />
        </button>
        <button aria-expanded={!p.rail} aria-label={p.rail ? 'Open sidebar' : 'Close sidebar'} className="btn ghost ico" data-rail onClick={p.onRail} type="button">
          <Icon id={p.rail ? 'i-panel-open' : 'i-panel'} key={p.rail ? 'open' : 'close'} />
        </button>
      </div>
      <nav className="sb-nav">
        <button className="sb-item" data-nav="new" onClick={p.onNewChat} type="button">
          <Icon id="i-plus" />
          <span className="lb">New chat</span>
        </button>
        <button className={p.view === 'watchers' ? 'sb-item on' : 'sb-item'} data-nav="watchers" onClick={p.onWatchers} type="button">
          <Icon id="i-bell" />
          <span className="lb">Watchers</span>
          <span className="wcnt" hidden={!n} title={`${n} active watcher${n === 1 ? '' : 's'}`}>
            <i />
            {n}
          </span>
          {p.pausedWatchers ? <span className="bd9">{p.pausedWatchers} paused</span> : null}
        </button>
      </nav>
      <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', minHeight: 0 }}>
        <div className="sb-sec" hidden={!p.sessions.length}>
          Recent chats
        </div>
        <ChatList currentId={p.view === 'chat' ? p.currentId : null} onDelete={p.onDeleteChat} onOpen={p.onOpenChat} onRename={p.onRenameChat} onShare={p.onShareChat} sessions={p.sessions} />
      </div>
      <AccountRow {...p} />
      {p.resizer}
    </aside>
  );
}
