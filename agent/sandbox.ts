import { defineSandbox } from 'eve/sandbox';

/**
 * Same sandbox as eve's default (no backend pinned → Vercel Sandbox when hosted, Docker locally).
 * This file exists only for `revalidationKey`.
 *
 * Vercel Sandbox snapshots are regional: eve starts every chat session from its template snapshot,
 * and a session created in another region than that snapshot fails with `snapshot_region_mismatch`
 * (eve only rebuilds a template on 410, not on that 400). The region comes from the project's
 * default sandbox region (eve's bundled SDK has no per-create `region`). So when the project's
 * sandbox region changes, bump this key in the SAME rollout: the new key makes eve build a fresh
 * template — in the new default region — instead of reusing the old region's snapshot.
 *
 *   2026-11-30  iad1 → bom1 (functions and the database are in Mumbai/Bangalore)
 */
export default defineSandbox({
  revalidationKey: () => 'sandbox-region-bom1',
  // No template setup of our own; eve requires a bootstrap whenever revalidationKey is set.
  async bootstrap() {},
});
