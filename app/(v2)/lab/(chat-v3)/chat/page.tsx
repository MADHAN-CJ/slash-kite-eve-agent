import type { Metadata } from 'next';
import { assertLab } from '@/lib/v2/lab';
import { ChatLab } from './chat-lab';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Chat (new design, sample data)' };

export default async function ChatLabPage({ searchParams }: { searchParams: Promise<{ s?: string; theme?: string }> }) {
  assertLab();
  const { s = 'new', theme } = await searchParams;
  return <ChatLab state={s} theme={theme === 'light' || theme === 'dark' ? theme : undefined} />;
}
