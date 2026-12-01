/**
 * Error scrubbing for logs and error tracking (go-live 6.3). Pure, no Node APIs — the browser
 * (instrumentation-client.ts), Next route handlers and the eve agent bundle all import it.
 *
 * Why: drizzle-orm (0.45) builds every failed-query error as
 *   `Failed query: <sql>\nparams: <values>`
 * so logging `e.message` printed the VALUES being written — chat message text (persist hook),
 * emails, OTP rows, encrypted Kite tokens. Everything that leaves the process (console, PostHog)
 * goes through here first.
 */
const MAX_LEN = 500;

const RULES: Array<[RegExp, string]> = [
  // drizzle: everything from the params line on
  [/\n?params:[\s\S]*$/, '\nparams: [redacted]'],
  // credentials inside URLs (postgres://user:pass@host, https://user:pass@…)
  [/:\/\/[^/\s:@]+:[^@\s/]+@/g, '://[redacted]@'],
  // query-string secrets (access_token=…, api_key=…, request_token=…, code=…)
  [/\b(access_token|refresh_token|request_token|api_key|api_secret|token|secret|password|code)=[^&\s"']+/gi, '$1=[redacted]'],
  // auth header values: `Bearer <x>`, Kite's `Authorization: token <api_key>:<access_token>`
  [/\bBearer\s+[A-Za-z0-9._~+/=:-]{8,}/g, 'Bearer [redacted]'],
  [/\b(authorization["']?\s*[:=]\s*["']?token)\s+[A-Za-z0-9._~+/=:-]{8,}/gi, '$1 [redacted]'],
  // JWTs
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[jwt]'],
  // emails
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]'],
  // long opaque strings: API keys, hashes, base64 ciphertext, Kite tokens (>= 32 chars)
  [/[A-Za-z0-9_+/=-]{32,}/g, '[secret]'],
];

/** Scrub free text that may end up in a log line or an error report. */
export function redact(text: string): string {
  let out = text;
  for (const [re, sub] of RULES) out = out.replace(re, sub);
  return out.length > MAX_LEN ? `${out.slice(0, MAX_LEN)}…` : out;
}

type QueryError = Error & { query?: unknown; params?: unknown; cause?: unknown };

/** A loggable one-line description of any thrown value, with data values removed. */
export function safeErrorMessage(e: unknown): string {
  if (!(e instanceof Error)) return redact(String(e));
  const err = e as QueryError;
  if (typeof err.query === 'string' && 'params' in err) {
    // drizzle query error: keep the SQL shape (placeholders only) and the driver's reason
    const reason = err.cause instanceof Error ? ` — ${err.cause.message}` : '';
    return redact(`Failed query: ${err.query.slice(0, 200)}${reason}`);
  }
  return redact(err.message);
}

/**
 * A copy of the error that is safe to send to an error tracker: same name and stack frames,
 * scrubbed message, no `cause` chain (pg errors carry row values in `detail`).
 */
export function sanitizedError(e: unknown): Error {
  const name = e instanceof Error ? e.name : 'NonErrorThrown';
  const message = safeErrorMessage(e);
  const out = new Error(message);
  out.name = name;
  const frames = e instanceof Error && e.stack ? e.stack.split('\n').filter((l) => /^\s+at /.test(l)) : [];
  out.stack = [`${name}: ${message}`, ...frames].join('\n');
  return out;
}
