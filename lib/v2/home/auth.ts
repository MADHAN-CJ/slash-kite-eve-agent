import { requestOtp, setSession, type SessionUser } from '@/lib/client/settings';

interface VerifiedSession {
  isNewAccount?: boolean;
  ok: true;
  token: string;
  user: SessionUser;
}

interface RejectedSession {
  ok: false;
  status: number;
  error: string;
}

/** Which sheet to open as soon as the page loads (`?auth=signin|signup`, or a `returnTo` deep link), if any. */
export type OpenOnLoad = 'signin' | 'signup' | null;

export function homepageAuth(signedIn: boolean, openOnLoad: OpenOnLoad) {
  return {
    signedIn,
    openOnLoad,
    send: requestOtp,
    async verify(email: string, code: string): Promise<VerifiedSession | RejectedSession> {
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
        const { token, user, isNewAccount } = (await response.json()) as Omit<VerifiedSession, 'ok'>;
        return { ok: true, token, user, isNewAccount };
      } catch {
        return { ok: false, status: 0, error: 'Could not reach /markets. Try again.' };
      }
    },
    saveSession(session: VerifiedSession) {
      setSession(session.token, session.user);
    },
  };
}
