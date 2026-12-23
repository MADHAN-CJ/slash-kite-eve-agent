/**
 * Sending from the empty screen is one movement (markets-hero chat-app `ask`):
 * the heading and hints lift away, the typed text travels into its bubble and
 * the box glides from the middle to the bottom.
 */

const EASE = 'cubic-bezier(.2,.8,.2,1)';

export interface Flight {
  readonly ghost: HTMLElement | null;
  /** Where the box stood, and how tall its text was, before the screen changed. */
  readonly top: number;
  readonly height: number;
  readonly faded: HTMLElement[];
}

export const stillMotion = (): boolean => window.matchMedia('(prefers-reduced-motion:reduce)').matches;

function ghostOf(box: HTMLTextAreaElement, text: string): HTMLElement {
  const r = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const left = parseFloat(cs.paddingLeft);
  const g = document.createElement('div');
  g.className = 'fly';
  g.textContent = text;
  g.setAttribute('aria-hidden', 'true');
  Object.assign(g.style, {
    left: `${r.left + left}px`,
    top: `${r.top + parseFloat(cs.paddingTop)}px`,
    width: `${r.width - left - parseFloat(cs.paddingRight)}px`,
    font: cs.font,
    lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing,
    color: cs.color,
  });
  document.body.append(g);
  return g;
}

/** Before the screen changes. Resolves once the heading and hints are gone. */
export async function takeOff(dock: HTMLElement, text: string): Promise<Flight> {
  const box = dock.querySelector<HTMLTextAreaElement>('#box');
  const ghost = box && !text.includes('\n') ? ghostOf(box, text) : null;
  box?.classList.add('hold');
  const faded = [...dock.querySelectorAll<HTMLElement>('.hello,.starts,.wrow')];
  await Promise.all(
    faded.map((el) =>
      el
        .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 150, easing: 'ease-out' })
        .finished.then(() => {
          el.style.opacity = '0';
        })
        .catch(() => {}),
    ),
  );
  return { ghost, faded, top: dock.querySelector('#field')?.getBoundingClientRect().top ?? 0, height: box?.offsetHeight ?? 0 };
}

/** Right after the conversation replaced the empty screen, before it paints. */
export function land(dock: HTMLElement, bubble: HTMLElement | null, f: Flight): void {
  const box = dock.querySelector<HTMLTextAreaElement>('#box');
  const top = dock.querySelector('#field')?.getBoundingClientRect().top ?? f.top;
  const height = box?.offsetHeight ?? f.height;
  const glide = { duration: 520, easing: EASE };
  dock.animate([{ transform: `translateY(${f.top - top + (f.height - height)}px)` }, { transform: 'none' }], glide);
  if (box && height !== f.height) box.animate([{ height: `${f.height}px` }, { height: `${height}px` }], glide);
  for (const el of f.faded) el.style.opacity = '';
  window.setTimeout(() => box?.classList.remove('hold'), 600);

  if (!bubble) {
    f.ghost?.remove();
    return;
  }
  const look = getComputedStyle(bubble);
  if (!f.ghost) {
    bubble.animate({ opacity: [0, 1] }, { duration: 260, delay: 140, fill: 'backwards' });
    return;
  }
  const ghost = f.ghost;
  const range = document.createRange();
  range.selectNodeContents(bubble);
  const to = range.getBoundingClientRect();
  const from = getComputedStyle(ghost);
  bubble.animate({ backgroundColor: ['rgba(0,0,0,0)', look.backgroundColor] }, { duration: 320, delay: 140, fill: 'backwards' });
  const flight = ghost.animate(
    [
      { left: from.left, top: from.top, width: from.width, fontSize: from.fontSize, lineHeight: from.lineHeight, color: from.color },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width + 2}px`, fontSize: look.fontSize, lineHeight: look.lineHeight, color: look.color },
    ],
    { duration: 460, easing: EASE, fill: 'forwards' },
  );
  bubble.style.color = 'transparent';
  const settle = () => {
    bubble.style.color = '';
    ghost.remove();
  };
  flight.onfinish = settle;
  flight.oncancel = settle;
}

/** The question was not taken: put the empty screen back. */
export function abort(dock: HTMLElement | null, f: Flight): void {
  f.ghost?.remove();
  for (const el of f.faded) el.style.opacity = '';
  dock?.querySelector('#box')?.classList.remove('hold');
}
