/**
 * The product-analytics event catalogue (PostHog, go-live 4.2). One place, typed, shared by the
 * browser (lib/client/analytics.ts) and the server (agent/lib/analytics.ts).
 *
 * Rules (user decisions 2026-11-30): explicit events only — no autocapture, no session replay;
 * distinct id = our internal user UUID, never the email. Properties are counts, enums and
 * durations ONLY: never message text, tickers, holdings, amounts, emails or Kite ids.
 */
export interface AnalyticsEvents {
  /** Browser, anonymous until login: the user asked for a login code. */
  login_code_requested: { existing_account: boolean };
  /** Server: first successful code check for a new email (account created). */
  signed_up: Record<string, never>;
  /** Server: successful code check for an existing account. */
  logged_in: Record<string, never>;
  /** Server: explicit sign-out. */
  logged_out: Record<string, never>;
  /** Server: the user started the Zerodha login. */
  kite_connect_started: Record<string, never>;
  /** Server: Zerodha login finished and the session was stored. */
  kite_connected: Record<string, never>;
  /** Server: Zerodha login came back cancelled or failed. */
  kite_connect_failed: { reason: 'cancelled' | 'error' };
  /** Server: the user disconnected Zerodha. */
  kite_disconnected: Record<string, never>;
  /** Server: first message of a new chat. */
  chat_started: Record<string, never>;
  /** Server: a follow-up message in an existing chat. */
  chat_message_sent: Record<string, never>;
  /** Server: a message was refused because this month's credits are used up. */
  credits_exhausted: Record<string, never>;
  /** Agent: one assistant turn finished (or failed). */
  chat_turn_completed: {
    outcome: 'completed' | 'failed';
    turn_number: number;
    duration_ms: number;
    steps: number;
    tool_calls: number;
    tool_errors: number;
    /** Distinct tool names used in the turn, e.g. kite__run_python, web_search. */
    tools: string[];
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    cost_usd: number | null;
    model: string | null;
  };
  /** Server: pause / resume / cancel from the watchers screen. */
  watcher_updated: { action: 'pause' | 'resume' | 'cancel' };
  /** Browser: the Trade-on-Kite ticket was opened. */
  trade_ticket_opened: Record<string, never>;
}

export type AnalyticsEvent = keyof AnalyticsEvents;
