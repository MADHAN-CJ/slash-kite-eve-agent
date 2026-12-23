/**
 * Plays an icon's small movement while its button is hovered or focused
 * (markets-hero chat-kit/kit.js). Plain Web Animations; the shapes and their
 * movements are data in `icon-data.ts`.
 */

type Value = number | string;
type Motion = Record<string, unknown>;

export interface IconNode {
  readonly t: string;
  readonly a?: Record<string, string | number>;
  readonly s?: Record<string, string>;
  readonly m?: Motion;
  readonly k?: readonly IconNode[];
}

interface Timing {
  duration?: number;
  delay?: number;
  ease?: string | number[];
  times?: number[];
  repeat?: number;
  repeatType?: string;
}

const EASE: Record<string, string> = {
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
  linear: 'linear',
  circOut: 'cubic-bezier(0,.55,.45,1)',
  circIn: 'cubic-bezier(.55,0,1,.45)',
  circInOut: 'cubic-bezier(.85,0,.15,1)',
  backOut: 'cubic-bezier(.34,1.56,.64,1)',
  backIn: 'cubic-bezier(.36,0,.66,-.56)',
};

/** What the pointer has to be over for the icon to move. */
const HOST = 'button,summary,a,.wr,.es,.sb-item,.sb-foot';

const list = (v: unknown): Value[] => (Array.isArray(v) ? v : [v as Value]);

function timing(m: Motion, prop: string): Timing {
  const t = (m.transition ?? {}) as Record<string, unknown>;
  const own = t[prop];
  return { ...t, ...(own && typeof own === 'object' && !Array.isArray(own) ? own : {}) } as Timing;
}

function options(t: Timing, fallback: number): KeyframeAnimationOptions {
  return {
    duration: (t.duration || fallback) * 1000,
    delay: (t.delay || 0) * 1000,
    fill: 'none',
    easing: Array.isArray(t.ease) ? `cubic-bezier(${t.ease.join(',')})` : (EASE[t.ease ?? ''] ?? 'ease-in-out'),
    ...(t.repeat ? { iterations: t.repeat + 1 } : {}),
    ...(t.repeatType === 'reverse' ? { direction: 'alternate' as const } : {}),
  };
}

function frames(values: Value[], t: Timing, prop: string, css: (v: Value, i: number) => string): Keyframe[] {
  const n = values.length;
  const times = t.times?.length === n ? t.times : null;
  return values.map((v, i) => ({ [prop]: css(v, i), offset: times ? times[i] : n === 1 ? 1 : i / (n - 1) }));
}

export function planMotion(m: Motion): [Keyframe[], KeyframeAnimationOptions][] {
  const out: [Keyframe[], KeyframeAnimationOptions][] = [];
  const base = timing(m, '').duration || 0.5;
  const push = (key: string, prop: string, css: (v: Value) => string) => {
    if (m[key] === undefined) return;
    const t = timing(m, key);
    out.push([frames(list(m[key]), t, prop, css), options(t, base)]);
  };
  if (m.x !== undefined || m.y !== undefined) {
    const x = list(m.x ?? 0);
    const y = list(m.y ?? 0);
    const at = (a: Value[], i: number) => a[Math.min(i, a.length - 1)];
    const xs = Array.from({ length: Math.max(x.length, y.length) }, (_, i) => at(x, i));
    const t = timing(m, m.x !== undefined ? 'x' : 'y');
    out.push([frames(xs, t, 'translate', (v, i) => `${v}px ${at(y, i)}px`), options(t, base)]);
  }
  push('rotate', 'rotate', (v) => `${v}deg`);
  if (m.scale !== undefined) push('scale', 'scale', String);
  else if (m.scaleX !== undefined) push('scaleX', 'scale', (v) => `${v} 1`);
  else push('scaleY', 'scale', (v) => `1 ${v}`);
  push('opacity', 'opacity', String);
  push('strokeDashoffset', 'strokeDashoffset', String);
  push('strokeDasharray', 'strokeDasharray', String);
  push('pathLength', 'strokeDasharray', (v) => `${v} 1`);
  return out;
}

const moves = (nodes: readonly IconNode[]): boolean => nodes.some((n) => n.m !== undefined || (n.k !== undefined && moves(n.k)));

/** Wires the hover movement; returns the cleanup. Does nothing with reduced motion. */
export function attachIconMotion(svg: SVGSVGElement, nodes: readonly IconNode[]): (() => void) | undefined {
  if (!moves(nodes) || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const parts: [Element, ReturnType<typeof planMotion>][] = [];
  const walk = (parent: Element, children: readonly IconNode[]) =>
    children.forEach((n, i) => {
      const el = parent.children[i];
      if (!el) return;
      if (n.m) {
        if (n.m.pathLength !== undefined) el.setAttribute('pathLength', '1');
        parts.push([el, planMotion(n.m)]);
      }
      if (n.k) walk(el, n.k);
    });
  walk(svg, nodes);

  let running: Animation[] = [];
  const stop = () => {
    for (const a of running) a.cancel();
    running = [];
  };
  const play = () => {
    stop();
    running = parts.flatMap(([el, plans]) => plans.map(([k, o]) => el.animate(k, o)));
  };
  const host = svg.closest(HOST) ?? svg;
  host.addEventListener('mouseenter', play);
  host.addEventListener('mouseleave', stop);
  host.addEventListener('focusin', play);
  host.addEventListener('focusout', stop);
  return () => {
    stop();
    host.removeEventListener('mouseenter', play);
    host.removeEventListener('mouseleave', stop);
    host.removeEventListener('focusin', play);
    host.removeEventListener('focusout', stop);
  };
}
