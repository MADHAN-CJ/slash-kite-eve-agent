import { bigNumber, fmtNum, type W8 } from '@/lib/v2/watcher-view';

/**
 * A running watcher in one short line, for the ticker above the chat and the
 * pills over the box. The number is the value its last check read, shown with
 * that check's time: it is not a live price, so nothing here says how far away
 * the level is right now.
 */

const NAMES: Record<string, string> = {
  CRUDEOIL: 'Crude oil', CRUDEOILM: 'Crude oil mini', NATURALGAS: 'Natural gas', GOLD: 'Gold', GOLDM: 'Gold mini', SILVER: 'Silver', SILVERM: 'Silver mini',
  NIFTY: 'Nifty 50', 'NIFTY 50': 'Nifty 50', BANKNIFTY: 'Bank Nifty', 'NIFTY BANK': 'Bank Nifty', FINNIFTY: 'Fin Nifty', SENSEX: 'Sensex',
  SBIN: 'SBI', INFY: 'Infosys', HDFCBANK: 'HDFC Bank', ICICIBANK: 'ICICI Bank', AXISBANK: 'Axis Bank', TATAMOTORS: 'Tata Motors', SUNPHARMA: 'Sun Pharma', RELIANCE: 'Reliance',
};

/** "RELIANCE" reads as "Reliance"; a ticker we have no name for keeps its own spelling. */
export const symbolName = (sym: string): string => NAMES[sym.toUpperCase()] ?? sym;

/** On its schedule now: not paused, stopped or finished. */
export const running = (list: readonly W8[]): W8[] => list.filter((w) => w.st === 'watching' || w.st === 'met');

const levelText = (w: W8): string => {
  const n = w.level ?? 0;
  return fmtNum(n, Number.isInteger(n) ? 0 : (String(n).split('.')[1]?.length ?? 0));
};

/** The rule is about an indicator, not the price: the number needs its name beside it. */
const indicator = (w: W8): string => /\b(RSI|MACD|ATR|ADX|EMA|SMA|VWAP|PCR)\b/i.exec(w.rule)?.[1].toUpperCase() ?? '';

/** "Reliance < 2,861", or the rule itself when it names no level. */
export function pillText(w: W8): string {
  if (w.level === null || !w.direction) return w.rule;
  return [symbolName(w.sym), indicator(w), w.direction === 'below' ? '<' : '>', levelText(w)].filter(Boolean).join(' ');
}

export interface TickerItem {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly note: string;
}

export function tickerItem(w: W8): TickerItem {
  const rule = w.level === null || !w.direction ? w.rule : [indicator(w), w.direction, levelText(w)].filter(Boolean).join(' ');
  const checked = w.now === null || w.lastChecked === '—' ? 'not checked yet' : `checked ${w.lastChecked}`;
  return { id: w.id, name: symbolName(w.sym), value: bigNumber(w), note: `${rule} · ${checked}` };
}

/** The strip scrolls by half its width, so the first half has to fill the screen: at least 8 items. */
export function tickerLoop(items: readonly TickerItem[]): { half: TickerItem[]; seconds: number } {
  if (!items.length) return { half: [], seconds: 0 };
  const half = Array.from({ length: Math.ceil(8 / items.length) }, () => items).flat();
  return { half, seconds: Math.max(40, half.length * 7) };
}
