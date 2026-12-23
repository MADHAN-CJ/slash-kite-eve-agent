import { requestOtp, setSession, type SessionUser } from '@/lib/client/settings';

type Sent = { ok: true; existingAccount: boolean } | { ok: false; error: string };
type Verified = { ok: true; isNewAccount: boolean } | { ok: false; status: number; error: string };

export interface AuthApi {
  send(email: string): Promise<Sent>;
  /** Checks the code and, when it is right, stores the session. */
  verify(email: string, code: string): Promise<Verified>;
}

/** The real thing: the app's own email-code endpoints. */
export const liveAuth: AuthApi = {
  send: requestOtp,
  async verify(email, code) {
    try {
      const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        return { ok: false, status: response.status, error: body?.error ?? 'Could not verify the code.' };
      }
      const body = (await response.json()) as { token: string; user: SessionUser; isNewAccount?: boolean };
      setSession(body.token, body.user);
      return { ok: true, isNewAccount: body.isNewAccount === true };
    } catch {
      return { ok: false, status: 0, error: 'Could not reach /markets. Try again.' };
    }
  },
};

/** The state lab: the prototype's demo rules. The first code is 000000 and each send makes the next one; `sent` = codes already out. */
export function labAuth(sent: number): AuthApi {
  let code = sent - 1;
  return {
    async send(email) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (!navigator.onLine) return { ok: false, error: '' };
      code += 1;
      return { ok: true, existingAccount: email.toLowerCase() === 'returning@example.com' };
    },
    async verify(email, entered) {
      if (Number(entered) !== Math.max(code, 0)) return { ok: false, status: 401, error: '' };
      return { ok: true, isNewAccount: email.toLowerCase() !== 'returning@example.com' };
    },
  };
}
