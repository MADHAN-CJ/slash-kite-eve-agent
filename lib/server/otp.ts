import { randomInt } from 'node:crypto';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db, type Db } from '@/agent/lib/db/client';
import { redact } from '@/agent/lib/safe-error';
import { onboarding, notificationPreferences } from '@/agent/lib/db/schema';
import { otps, users } from '@/agent/lib/db/mcp-schema';
import { otpHash } from './mcp-crypto';
import { HttpError } from './auth';
import { EMAIL_FROM } from './emails';
import { otpEmail } from './notifications/otp';

/**
 * Email OTP login (/markets semantics): 6-digit code, 10-minute life, single
 * use, cooldown between sends. Codes live in the MCP's `otps` table, hashed
 * exactly as the MCP hashes them, and a verified login upserts the MCP's
 * `users` row — logging in here IS logging in to the MCP (plan D15). Without a
 * RESEND_API_KEY the code is logged to the server console (dev only).
 * Dev login: when DEV_LOGIN_EMAIL + DEV_LOGIN_CODE are set that address accepts
 * that fixed code and is never emailed. In production this works for the
 * directory reviewers' account only (REVIEWER_LOGIN_EMAIL, the same exception
 * the MCP's deploy script makes); any other address there is ignored.
 */

export const REVIEWER_LOGIN_EMAIL = 'mcp-review@theaicompany.org';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = Number(process.env.OTP_COOLDOWN_SECONDS ?? 30) * 1000;
/**
 * Brute-force limits (pentest AUTH-01 / AUTH-07, 2026-11-30). A wrong code shortens the latest
 * code's life by TTL / OTP_MAX_ATTEMPTS, so it is dead after that many misses wherever and
 * however fast they arrive — no extra column on the MCP-owned `otps` table. Sends are capped
 * per address per hour (the MCP's own sends count too: same table).
 */
const OTP_MAX_ATTEMPTS = Math.max(1, Number(process.env.OTP_MAX_ATTEMPTS ?? 5));
const OTP_ATTEMPT_PENALTY_S = OTP_TTL_MS / 1000 / OTP_MAX_ATTEMPTS;
const OTP_MAX_PER_HOUR = Math.max(1, Number(process.env.OTP_MAX_PER_HOUR ?? 5));

export function devLogin(env: NodeJS.ProcessEnv = process.env): { email: string; code: string } | null {
  const email = env.DEV_LOGIN_EMAIL?.trim().toLowerCase();
  const code = env.DEV_LOGIN_CODE?.trim();
  if (!email || !code) return null;
  if (env.NODE_ENV === 'production' && email !== REVIEWER_LOGIN_EMAIL) return null;
  return { email, code };
}

const normalize = (email: string) => email.trim().toLowerCase();

export async function requestOtp(rawEmail: string, userAgent = ''): Promise<{ existingAccount: boolean }> {
  const email = normalize(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  const existingAccount = Boolean(await db().query.users.findFirst({ where: eq(users.email, email), columns: { id: true } }));
  if (devLogin()?.email === email) return { existingAccount }; // fixed code, nothing to send

  const recent = await db().query.otps.findFirst({
    where: and(eq(otps.email, email), gt(otps.createdAt, new Date(Date.now() - OTP_COOLDOWN_MS))),
  });
  if (recent) throw new HttpError(429, 'A code was just sent — wait a moment before requesting another.');
  const [sentLastHour] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(otps)
    .where(and(eq(otps.email, email), gt(otps.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
  if ((sentLastHour?.n ?? 0) >= OTP_MAX_PER_HOUR) {
    throw new HttpError(429, 'Too many codes were requested for this address — try again in an hour.');
  }

  const code = String(randomInt(100000, 1000000));
  const [issued] = await db()
    .insert(otps)
    .values({ email, codeHash: otpHash(code, email), expiresAt: new Date(Date.now() + OTP_TTL_MS) })
    .returning({ id: otps.id });
  try {
    await sendOtpEmail(email, code, existingAccount, userAgent);
  } catch (error) {
    await db().delete(otps).where(eq(otps.id, issued.id));
    throw error;
  }
  return { existingAccount };
}

export async function verifyOtp(rawEmail: string, code: string): Promise<{ userId: string; email: string; isNewAccount: boolean }> {
  const email = normalize(rawEmail);
  const trimmed = code.trim();
  const dev = devLogin();
  // A miss returns null instead of throwing so the transaction COMMITS the attempt penalty.
  const result = await db().transaction(async (tx) => {
    const valid = dev && dev.email === email ? trimmed === dev.code : await consumeStoredOtp(tx, email, trimmed);
    if (!valid) return null;

    const [created] = await tx
      .insert(users)
      .values({ email })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email });
    if (created) {
      await tx.insert(onboarding).values({ userId: created.id });
      await tx.insert(notificationPreferences).values({ userId: created.id, enrolledAt: new Date() });
      return { userId: created.id, email: created.email, isNewAccount: true };
    }

    const existing = await tx.query.users.findFirst({ where: eq(users.email, email) });
    if (!existing) throw new HttpError(409, 'Your account changed. Request another code.');
    return { userId: existing.id, email: existing.email, isNewAccount: false };
  });
  if (!result) throw new HttpError(401, 'Invalid or expired code.');
  return result;
}

type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * One atomic statement: a match consumes the latest live code; a miss shortens its life by
 * OTP_ATTEMPT_PENALTY_S. The row lock serialises concurrent guesses, and each one re-checks
 * `expires_at > now()` after the previous commit, so a burst cannot exceed OTP_MAX_ATTEMPTS.
 */
async function consumeStoredOtp(tx: Transaction, email: string, code: string): Promise<boolean> {
  // A resend supersedes earlier codes even if they have time left.
  const latest = tx
    .select({ id: otps.id })
    .from(otps)
    .where(eq(otps.email, email))
    .orderBy(desc(otps.id))
    .limit(1);
  const hash = otpHash(code, email);
  const matches = sql`${otps.codeHash} = ${hash}`;
  const updated = await tx
    .update(otps)
    .set({
      consumedAt: sql`CASE WHEN ${matches} THEN now() ELSE NULL END`,
      expiresAt: sql`CASE WHEN ${matches} THEN ${otps.expiresAt}
        ELSE ${otps.expiresAt} - make_interval(secs => ${OTP_ATTEMPT_PENALTY_S}::double precision) END`,
    })
    .where(and(eq(otps.id, latest), isNull(otps.consumedAt), gt(otps.expiresAt, sql`now()`)))
    .returning({ consumed: sql<boolean>`${otps.consumedAt} IS NOT NULL` });
  return updated[0]?.consumed === true;
}

async function sendOtpEmail(email: string, code: string, returning: boolean, userAgent: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === 'production')
      throw new HttpError(503, 'Email delivery is unavailable. Try again later.');
    console.warn(`[otp] RESEND_API_KEY unset — login code for ${email}: ${code}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      // Sender must be on a Resend-verified domain (slash.markets since 2026-12-09; codeongrass.com before).
      from: EMAIL_FROM,
      to: [email],
      ...otpEmail({ email, code, returning, userAgent, at: new Date() }),
    }),
  });
  if (!res.ok) {
    // Resend's error body can echo the recipient address — scrub before logging.
    console.error('[otp] Resend send failed:', res.status, redact(await res.text().catch(() => '')));
    throw new HttpError(502, 'Could not send the login code — try again.');
  }
}
