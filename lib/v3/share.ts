/** Sharing a chat copies it as plain text, question by question. */

export const transcript = (messages: readonly { role: string; content: string }[]): string =>
  messages
    .filter((m) => m.content.trim())
    .map((m) => `${m.role === 'user' ? 'You' : '/markets'}: ${m.content.trim()}`)
    .join('\n\n');

/**
 * Copies text that is still being fetched. Safari only allows a copy that starts
 * inside the click, so the clipboard is handed the promise, not the result.
 */
export async function copyLater(text: Promise<string>): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard.write) return navigator.clipboard.writeText(await text);
  const failed = text.then(() => null, (e: unknown) => ({ e }));
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]);
  } catch (e) {
    // The browser hides why the text never came; report the real reason (a lost session).
    throw (await failed)?.e ?? e;
  }
}
