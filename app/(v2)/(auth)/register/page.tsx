import type { Metadata } from 'next';
import { AuthPage } from '@/components/v2/auth/auth-page';

export const metadata: Metadata = { title: 'Sign up · /markets' };

export default function RegisterPage() {
  return <AuthPage mode="signup" />;
}
