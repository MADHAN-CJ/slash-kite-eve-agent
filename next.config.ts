import type { NextConfig } from "next";
import { withEve } from "eve/next";

const nextConfig: NextConfig = {
  // Dev only: let the ngrok tunnel load /_next/* dev resources (incl. the HMR
  // websocket). Next 16 blocks cross-origin dev requests by default.
  allowedDevOrigins: ["*.ngrok-free.app"],
  // PostHog (go-live 4.1): the browser sends to our own /ingest, proxied to PostHog US Cloud,
  // so ad-blockers don't drop product events. skipTrailingSlashRedirect: PostHog's API paths
  // end in "/" and must not be redirected.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
    ];
  },
};

export default withEve(nextConfig);
