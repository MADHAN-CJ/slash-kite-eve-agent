import { notFound } from 'next/navigation';
import { assertLab, FLOWS } from '@/lib/v2/lab';
import { AuthLab } from '@/components/v2/auth/auth-page';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  assertLab();
  const flow = FLOWS.find((item) => item.id === 'signup');
  const state = (await searchParams).s ?? flow?.default;
  if (!state || !flow?.states.some((item) => item.id === state)) notFound();
  return <AuthLab state={state} />;
}
