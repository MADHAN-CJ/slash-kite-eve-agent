import { timingSafeEqual } from "node:crypto";
import { eveChannel } from "eve/channels/eve";
import { type AuthFn, localDev, vercelOidc } from "eve/channels/auth";
import { DATA_SOURCE_ATTRIBUTE, DATA_SOURCE_HEADER, parseDataSource } from "#lib/data-source.js";

/**
 * Production posture (plan Phase 5): browsers NEVER talk to eve directly —
 * every session call goes through the app's proxy (/api/eve/v1/*), which owns
 * credentials, thread ownership, and continuation tokens. The proxy
 * authenticates to eve with a shared secret (EVE_PROXY_SECRET, set in the
 * deployment env); direct browser requests carry no secret and are rejected.
 * `vercelOidc()` additionally admits the eve TUI / Vercel tooling, and
 * `localDev()` keeps localhost open for `eve dev` and bench scripts.
 *
 * The proxy also states the chat's data source (`x-zap-data-source`: kite | nse);
 * it becomes the `dataSource` auth attribute that picks the session's tools,
 * instructions and skill (agent/lib/data-source.ts). Only a request carrying the
 * proxy secret can set it.
 */
function proxySecret(): AuthFn<Request> {
  return (request) => {
    const secret = process.env.EVE_PROXY_SECRET;
    const presented = request.headers.get("x-eve-proxy-secret");
    if (!secret || !presented) return null; // skip — next entry decides
    const a = Buffer.from(presented);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const dataSource = parseDataSource(request.headers.get(DATA_SOURCE_HEADER));
    const attributes: Record<string, string> = dataSource ? { [DATA_SOURCE_ATTRIBUTE]: dataSource } : {};
    return {
      attributes,
      authenticator: "proxy-secret",
      principalId: "slash-kite-proxy",
      principalType: "service",
    };
  };
}

export default eveChannel({
  auth: [proxySecret(), vercelOidc(), localDev()],
});
