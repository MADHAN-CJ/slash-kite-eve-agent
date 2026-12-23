'use client';

import { createElement, type ReactNode, useEffect, useRef } from 'react';
import { ICONS, type IconId } from './icon-data';
import { attachIconMotion, type IconNode } from './icon-motion';

export type { IconId };

const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function draw(nodes: readonly IconNode[]): ReactNode {
  return nodes.map((n, i) => {
    const props: Record<string, unknown> = { key: i };
    for (const [k, v] of Object.entries(n.a ?? {})) props[camel(k)] = v;
    if (n.s) props.style = { transformBox: 'view-box', transformOrigin: n.s.transformOrigin ?? (n.s.originX ? `${n.s.originX} ${n.s.originY ?? '0'}` : undefined) };
    return createElement(n.t, props, n.k ? draw(n.k) : undefined);
  });
}

/** One icon of the chat design. `svg.i` is styled in kit.css; it moves a little on hover. */
export function Icon({ id, className }: { readonly id: IconId; readonly className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const nodes: readonly IconNode[] = ICONS[id];
  useEffect(() => (ref.current ? attachIconMotion(ref.current, nodes) : undefined), [nodes]);
  return (
    <svg aria-hidden="true" className={className ? `i ${className}` : 'i'} ref={ref} viewBox="0 0 24 24">
      {draw(nodes)}
    </svg>
  );
}

/** Kite's own mark (their logo, as the design uses it). */
export const KiteLogo = () => <img alt="" className="klogo" src="/v3/img/kite-logo.svg" />;
