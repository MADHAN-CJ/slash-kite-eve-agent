import { describe, expect, it } from 'vitest';
import { planMotion } from '@/components/v3/chat/icon-motion';
import type { W8 } from '@/lib/v2/watcher-view';
import { insertStock, matchStocks, mentionAt, nextBlank } from '@/lib/v3/composer-text';
import { transcript } from '@/lib/v3/share';
import { pillText, running, tickerItem, tickerLoop } from '@/lib/v3/watch-line';

const w = (o: Partial<W8>) => ({ id: 'a', sym: 'RELIANCE', rule: 'Price goes below 2,861', level: 2861, direction: 'below', now: '2948.4', lastChecked: '14:30', st: 'watching', ...o }) as W8;

describe('watcher lines', () => {
  it('shows the last checked value with its time, never a distance', () => {
    expect(tickerItem(w({}))).toMatchObject({ name: 'Reliance', value: '2,948.4', note: 'below 2,861 · checked 14:30' });
  });
  it('says when nothing was checked yet', () => {
    expect(tickerItem(w({ now: null, lastChecked: '—' }))).toMatchObject({ value: '—', note: 'below 2,861 · not checked yet' });
  });
  it('names the indicator, so its level does not read as a price', () => {
    expect(pillText(w({ sym: 'NIFTY', rule: 'RSI(14) goes under 30', level: 30 }))).toBe('Nifty 50 RSI < 30');
  });
  it('falls back to the rule, and keeps decimals and unknown symbols', () => {
    expect(pillText(w({ level: null, direction: null, rule: 'Volume doubles' }))).toBe('Volume doubles');
    expect(pillText(w({ sym: 'GOLDBEES', level: 99.5, direction: 'above' }))).toBe('GOLDBEES > 99.5');
  });
  it('counts only watchers on their schedule', () => {
    expect(running([w({}), w({ st: 'met' }), w({ st: 'paused' }), w({ st: 'error' }), w({ st: 'expired' })])).toHaveLength(2);
  });
  it('fills half the strip with at least 8 items', () => {
    const items = [w({}), w({ id: 'b' }), w({ id: 'c' })].map(tickerItem);
    expect(tickerLoop(items)).toMatchObject({ half: { length: 9 }, seconds: 63 });
    expect(tickerLoop([])).toEqual({ half: [], seconds: 0 });
  });
});

describe('message box text', () => {
  it('finds blanks', () => {
    expect(nextBlank('Compare [stock] and [stock]', 0)).toEqual([8, 15]);
    expect(nextBlank('Compare [stock] and [stock]', 15)).toEqual([20, 27]);
    expect(nextBlank('no blanks', 0)).toBeNull();
  });
  it('sees an @ word only right before the caret, not inside an email', () => {
    expect(mentionAt('compare @hd', 11)).toBe('hd');
    expect(mentionAt('@', 1)).toBe('');
    expect(mentionAt('me@example', 10)).toBeNull();
    expect(mentionAt('@tcs today', 10)).toBeNull();
  });
  it('puts the stock where the caret is', () => {
    expect(insertStock('a @tc b', 5, 'TCS')).toEqual({ text: 'a TCS  b', caret: 6 });
    expect(matchStocks('bank')).toEqual(['HDFC Bank', 'ICICI Bank', 'Bank Nifty']);
  });
});

describe('icon movement', () => {
  it('spreads the steps evenly unless times are given', () => {
    const [[frames, options]] = planMotion({ x: [0, 2, 0], transition: { duration: 0.6, ease: 'easeInOut' } });
    expect(frames).toEqual([{ translate: '0px 0px', offset: 0 }, { translate: '2px 0px', offset: 0.5 }, { translate: '0px 0px', offset: 1 }]);
    expect(options).toMatchObject({ duration: 600, easing: 'ease-in-out' });
  });
});

describe('sharing a chat', () => {
  it('names who said what and skips empty turns', () => {
    expect(transcript([{ role: 'user', content: 'Support on TCS?' }, { role: 'assistant', content: ' ' }, { role: 'assistant', content: 'Near 3,860.\n' }])).toBe('You: Support on TCS?\n\n/markets: Near 3,860.');
  });
});
