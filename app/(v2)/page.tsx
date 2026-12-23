import { redirect } from 'next/navigation';
import { prefillFromParams } from '@/lib/client/kite-publisher';
import { entryUrl } from '@/lib/v2/auth/routes';

/**
 * The public homepage lives on slash.markets; here `/` only sends people on. Trade deep links and the
 * Kite callback's full-page fallback go to the chat, everyone else to sign-in (or `?auth=signup`).
 * A signed-in visitor goes on to the chat from there, before first paint (AUTH_BOOT).
 */
export default async function Entry({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item);
  }
  if (prefillFromParams(query) || query.has('kite')) redirect(`/chat?${query}`);
  redirect(entryUrl(query));
}
