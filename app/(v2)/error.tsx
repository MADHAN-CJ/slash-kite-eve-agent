'use client';

import { ErrorFallback } from '@/components/v2/error-fallback';

/** Crash inside a v2 page: keep the root layout, show the fallback, report it (go-live 6.2). */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorFallback error={error} reset={reset} boundary="page" />;
}
