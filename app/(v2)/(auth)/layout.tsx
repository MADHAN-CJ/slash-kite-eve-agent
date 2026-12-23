import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/v2/auth.css';
import '@/styles/v2/auth-demo.css';

/** Sign-in and sign-up are white pages, whatever theme the chat uses. */
export const viewport: Viewport = { themeColor: '#FFFFFF', colorScheme: 'light', viewportFit: 'cover' };

export default function AuthLayout({ children }: { readonly children: ReactNode }) {
  return children;
}
