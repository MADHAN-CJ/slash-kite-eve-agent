'use client';

import '@/styles/v2/tokens.css';
import { ErrorFallback } from '@/components/v2/error-fallback';

/** Crash in the root layout itself: replaces the whole document (go-live 6.2). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html data-theme="dark" lang="en">
      <body style={{ margin: 0 }}>
        <ErrorFallback error={error} reset={reset} boundary="root" />
      </body>
    </html>
  );
}
