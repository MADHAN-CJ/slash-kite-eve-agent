---
name: nse-markets
description: "Use for NSE market data questions in this chat (NSE stocks, NSE indices, NFO futures; 15 minutes delayed, official NSE closes): prices, day OHLC vs the official previous close, intraday and daily candles, continuous futures, indicators, instrument lookup, market status. The LONG FORM of the slashnse reference in your instructions: every function, worked examples. Load it only when the instructions do not cover the question."
---

# Using this skill inside /markets (eve edition, NSE chats)

This document is the /markets NSE connector's own guide, the long form of the
`slashnse` reference in your instructions. Read these adjustments first; the
rest applies verbatim.

- **Tool names are prefixed.** The guide says `run_python` and `auth_status`;
  here they are the tools `nse__run_python` and `nse__auth_status` — already
  available, no search or loading needed. Same arguments, same results.
- **You have no bash, no files, no local Python.** Every computation runs
  inside `nse__run_python`. "Files persist between calls" below refers to the
  MCP's sandbox working directory, which you reach only through that tool.
- **This chat has no Kite tools.** No account data, no watchers. If the user
  wants their positions, holdings or an e-mail alert, tell them to start a new
  chat and pick **Kite**.
- **Web search.** You also have `web_search` (Tavily). Use it for news,
  events, results dates, corporate actions, policy and macro, "why did X
  move". Never for prices or candles — those come from `nse__run_python`.
  Cite the sources you lean on (title + URL).
- **Every script is shown to the user as a step with a receipt.** Make the
  FIRST line of each script a `#` comment in plain words saying what the step
  does; print the compact result, then as the LAST line print `@@source ` +
  one JSON object (`dataset`, `symbol`, `interval`, `rows`, `range`, ≤ 4
  `values` pairs). For a chart, also print `@@chart ` + one JSON object:
  `{"type":"candles","title":"NSE:TCS 15m","interval":15,"rows":[…≤500 rows from n.intraday_candles / n.daily_candles…]}`
  (`interval` in minutes; omit for daily). Use `ui:levels` / `ui:stat` blocks
  as your instructions describe and end every answer with a `ui:followups`
  block.
- **Access problems.** A tool error starting with `MCP_UNAVAILABLE`, or an
  `Unavailable` error inside a script, is our side: say so, suggest trying
  again in a minute. Never send the user to log in to Zerodha for this chat.

---


# /markets NSE data via Python

You have one data tool: **`run_python(code)`**. It runs your Python on /markets'
server against `slashnse`, a read-only library over /markets' own NSE data, and
returns whatever the script printed. Data never enters your context unless you print
it, so for anything beyond one number write a script and **print the conclusion**,
not the rows. `auth_status` tells you who is signed in.

There is **no broker account** on this server: no positions, holdings, funds, orders
or trading. If the user asks about their portfolio, say this thread uses NSE market
data only.

## What the data is

| Source | Gives | Timing |
| --- | --- | --- |
| Minute feed | intraday bars, latest price, today's OHLC so far | **15 minutes delayed** |
| NSE end-of-day files (bhavcopy) | official open/high/low/**close**, volume, futures **settlement price**, OI | cash ~16:30 IST, F&O ~19:20 IST |

- NSE's **official close is not the last trade**: F&O stocks close at the closing-auction
  price, other stocks at the last-30-minute VWAP, futures at the 15:15–15:45 VWAP. Quote
  closes from `daily_candles` rows with `source == "official"` or `ohlc()[key]["official_close"]`.
- Daily rows not yet published by NSE (normally today) have `source == "computed"` and
  `partial == True` until the session's last bar arrives.
- `ohlc()` gives `change` / `change_pct` against NSE's **official** previous close
  (`prev_close_source == "official"`), as broker apps show it.
- Candles are **as traded** (not split/bonus adjusted). Continuous futures are **not
  back-adjusted**: expect a step at each roll.
- Coverage: NSE cash (all series), NSE indices (a few G-Sec / newer indices are absent),
  NFO index and stock futures. No options, depth, BSE, MCX or currency.

## Mechanics

- Start every script with `import slashnse as n` (plus `json`, `statistics`, `math`,
  `datetime` as needed). Standard library only; no pandas, no numpy.
- A failing script returns its traceback as an error result. Read it and send a
  corrected script.
- Each script has a budget of about **40 data requests** (`CallBudgetExceeded`). Pass many
  instruments to ONE `n.ltp([...])` / `n.ohlc([...])` (200 per request) instead of looping;
  long candle windows are split into requests automatically (30 days per request at 1-min,
  100 days otherwise, 2000 days for daily).
- Files persist in the working directory between calls. Scripts are killed after 60 s by
  default (`timeout_seconds` up to 180).
- `print(n.help_api())` lists every function with its first doc line.
- After any call, `n.meta()` → `{delayed, delay_seconds, data_as_of, missing?}`. Use
  `data_as_of` (newest stored minute, IST) when the user cares about freshness.

## Errors that mean something

| Exception | Meaning | What to do |
| --- | --- | --- |
| `InstrumentNotFound` | No instrument matched the ref. | `n.search_instruments(q)`, then retry with its `key`. |
| `InvalidArgument` | Bad parameter or window too large. | Fix the call (the message says what). |
| `Unavailable` | Data service unreachable or a query timed out. | Wait and retry once; then tell the user. |
| `CallBudgetExceeded` | Too many requests in one script. | Batch, widen intervals, or split scripts. |

## Instruments

Refs accepted everywhere: a key `"NSE:RELIANCE"`, `"NSE_IDX:NIFTY 50"`,
`"NFO:FUTIDX_NIFTY_29DEC2026_XX_0"`; a plain symbol `"RELIANCE"`; an index alias `"NIFTY"`,
`"BANKNIFTY"`, `"FINNIFTY"`, `"MIDCPNIFTY"`, `"NIFTYNXT50"`; a futures trade symbol
`"NIFTY29DEC26FUT"`; an ISIN. Results are keyed by the canonical `key`.

```python
# {key, exchange, symbol, trade_symbol, instrument_type, underlying,
#  series, isin, expiry, lot_size, token, description, is_active}
n.instrument("NIFTY")
n.search_instruments("tata", exchange="NSE", instrument_type="EQ", limit=10)
n.futures_list("BANKNIFTY")[0]  # front-month future (nearest live expiry)
```

## Prices and candles

```python
n.ltp(["NSE:TCS", "NIFTY", "BANKNIFTY"])      # {key: price}  (15 min delayed)
n.ltp_of("RELIANCE")                          # one float
n.latest(["NSE:TCS"])                         # {key: {price, time}}
n.ohlc(["NSE:TCS", "NIFTY"])                  # {key: {date, open, high, low, close, volume, oi, last_time,
                                              #   official_close, prev_close, prev_close_source, change, change_pct}}
n.intraday_candles("NSE:TCS", 15, days_back=5)          # [{time, open, high, low, close, volume, oi}]
n.intraday_candles("NIFTY", 5, from_date="2026-12-01", to_date="2026-12-05", session="all")
n.daily_candles("NSE:TCS", days_back=365)               # [{date, open, high, low, close, volume, oi,
                                                        #   settlement_price, source, partial}]
n.continuous_futures("NIFTY", days_back=500)            # daily + {contract, expiry}
n.market_status()   n.holidays(2027)
```

Intervals: 1, 3, 5, 10, 15, 30, 60 minutes, aligned to 09:15 IST; `time` is the bar's
OPEN (IST). `session="regular"` (default) matches charting apps; `"all"` adds the closing
auction and post-close bars.

## Indicators, dates, helpers

Same functions as the Kite library. Indicators take a list of floats (`n.closes(rows)`)
and return a list aligned to the input, `None` while warming up. Feed CLOSED bars (drop
a `partial` daily row or the still-forming last intraday bar when it matters).

```python
n.closes(rows, field="close")
n.sma(values, period)        n.ema(values, period)       n.rsi(values, period=14)
n.macd(values, 12, 26, 9)    # {"macd", "signal", "histogram"}
n.bollinger(values, 20, 2.0) # {"upper", "middle", "lower"}
n.atr(rows, 14)              n.vwap(rows)                n.pct_change(values)
n.now()  n.today()  n.days_ago(n)  n.ymd(d)  n.to_ist(ts)  n.IST
n.pp(value, limit=4000)      n.help_api()                n.meta()      n.is_nan(x)
```

## Worked example

"Is NIFTY above its 50-day average, and how did it close yesterday?"

```python
import json, slashnse as n

rows = [r for r in n.daily_candles("NIFTY", days_back=120) if not r["partial"]]
closes = n.closes(rows)
sma50 = n.sma(closes, 50)[-1]
last = rows[-1]
print(
    json.dumps(
        {
            "date": last["date"],
            "close": last["close"],
            "source": last["source"],
            "sma50": round(sma50, 2),
            "above": last["close"] > sma50,
            "data_as_of": n.meta()["data_as_of"],
        }
    )
)
```

## Reporting back to the user

State numbers exactly as returned; never fill a gap with an invented value. Say the data
is **15 minutes delayed**, name the instrument (the NSE share, the index, which futures
contract), and say whether a close is NSE's official close or computed from the feed. Times
are IST.
