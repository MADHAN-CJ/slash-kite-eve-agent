/** Text rules of the message box: ready-made asks with [blanks], and the @ stock list. */

export const ASKS = [
  { icon: 't-levels', label: 'Find support and resistance', text: 'Where’s support and resistance on [stock]?' },
  { icon: 't-watcher', label: 'Set a watcher', text: 'Tell me when [stock] crosses [level]' },
  { icon: 't-scan', label: 'Scan for RSI', text: 'Scan for stocks with RSI under [number]' },
  { icon: 't-compare', label: 'Compare two stocks', text: 'Compare [stock] and [stock]' },
] as const;

export const STOCKS = ['Reliance', 'TCS', 'HDFC Bank', 'Infosys', 'ICICI Bank', 'Tata Motors', 'Sun Pharma', 'Nifty 50', 'Bank Nifty', 'Crude oil', 'Gold'] as const;

export const matchStocks = (query: string): string[] => STOCKS.filter((s) => s.toLowerCase().includes(query.toLowerCase())).slice(0, 7);

/** The next [blank] at or after `from`, as a selection range. */
export function nextBlank(text: string, from: number): [number, number] | null {
  const re = /\[[^\]]+\]/g;
  re.lastIndex = from;
  const m = re.exec(text);
  return m ? [m.index, m.index + m[0].length] : null;
}

/** What is typed after an @ just before the caret, or null when the caret is not in one. */
export function mentionAt(text: string, caret: number): string | null {
  return /(?:^|\s)@(\w*)$/.exec(text.slice(0, caret))?.[1] ?? null;
}

/** Replaces the @word before the caret with the stock's name; returns the new text and caret. */
export function insertStock(text: string, caret: number, stock: string): { text: string; caret: number } {
  const head = text.slice(0, caret).replace(/(^|\s)@\w*$/, (_, lead: string) => `${lead}${stock} `);
  return { text: head + text.slice(caret), caret: head.length };
}
