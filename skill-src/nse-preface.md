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

