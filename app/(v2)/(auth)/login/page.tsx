import type { Metadata } from 'next';
import { AuthPage } from '@/components/v2/auth/auth-page';

export const metadata: Metadata = { title: 'Sign in · /markets' };

export default function LoginPage() {
  return <AuthPage mode="signin" />;
}
