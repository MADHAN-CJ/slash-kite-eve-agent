'use client';

import { useEffect } from 'react';
import { captureError } from '@/lib/client/analytics';

/**
 * Shown when a page crashes (go-live 6.2). Reports the error once (scrubbed in before_send) and
 * offers a retry. Plain inline styles on the v2 tokens so it renders even if page CSS failed.
 */
export function ErrorFallback({
  error,
  reset,
  boundary,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  boundary: string;
}) {
  useEffect(() => {
    captureError(error, { boundary, digest: error.digest });
  }, [error, boundary]);

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px 16px',
        background: 'var(--bg, #0F1114)',
        color: 'var(--ink, #F5F7FA)',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, margin: '0 0 8px' }}>Something went wrong</h1>
        <p style={{ color: 'var(--body, #A9B1BD)', fontSize: 15, lineHeight: 1.5, margin: '0 0 20px' }}>
          This page hit an unexpected error. It has been reported. Try again, or reload the page.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            font: 'inherit',
            fontSize: 15,
            padding: '10px 18px',
            borderRadius: 10,
            border: '1px solid rgba(245,247,250,.2)',
            background: 'transparent',
            color: 'inherit',
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </div>
    </main>
  );
}
