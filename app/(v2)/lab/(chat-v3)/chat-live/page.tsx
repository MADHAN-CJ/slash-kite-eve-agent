import type { Metadata } from 'next';
import { ChatApp } from '@/components/v2/chat/chat-app';
import { assertLab } from '@/lib/v2/lab';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Chat (new design, your data)' };

/** The new shell on the signed-in user's own chats, watchers and Kite status. Answers, Watchers and Settings still have the old markup. */
export default function ChatLivePage() {
  assertLab();
  const connectorUrl = `${(process.env.KITE_MCP_URL ?? 'https://mcp.slash.markets').replace(/\/$/, '')}/`;
  return <ChatApp connectorUrl={connectorUrl} newDesign />;
}
