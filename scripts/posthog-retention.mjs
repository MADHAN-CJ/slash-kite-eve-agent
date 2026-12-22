// Read-only verification. Never changes settings or deletes events/profiles.
// Supply POSTHOG_PERSONAL_API_KEY securely in the local environment, not in chat.
// Needs project:read; the optional deletion estimate also needs query:read + org admin.
import 'dotenv/config';

const key = process.env.POSTHOG_PERSONAL_API_KEY;
const project = process.env.POSTHOG_PROJECT_ID || '693413';
const host = process.env.POSTHOG_HOST || 'https://us.posthog.com';
if (!key || !/^\d+$/.test(project) || !['https://us.posthog.com', 'https://eu.posthog.com'].includes(host)) {
  console.error('Set POSTHOG_PERSONAL_API_KEY, a numeric project ID, and an official PostHog app origin.');
  process.exit(1);
}
async function get(path) {
  const response = await fetch(`${host}/api/projects/${project}/${path}`, {
    headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`PostHog returned HTTP ${response.status}`);
  return response.json();
}
try {
  const projectInfo = await get('');
  // Verify this is the project actually receiving the deployed app's events.
  const publicKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!publicKey || projectInfo.api_token !== publicKey) {
    throw new Error('Project does not match NEXT_PUBLIC_POSTHOG_KEY; no keys are printed.');
  }
  const state = await get('events_retention/');
  // A project-level setting overrides the organization default.
  const effective = state.project_retention_months ?? state.retention_months;
  console.log(JSON.stringify({ project, projectName: projectInfo.name,
    retentionMonths: state.retention_months, projectOverrideMonths: state.project_retention_months,
    allowedMonths: state.retention_months_choices, nextDeletionOn: state.next_deletion_on,
    nextDeletionBefore: state.next_deletion_before, nextMonthlyCleanupOn: state.next_monthly_cleanup_on,
    effectiveMonths: effective, matchesPolicy: effective === 12,
  }, null, 2));
  if (effective !== 12) process.exitCode = 2;
} catch (error) {
  // Do not print response bodies, credentials or request headers.
  console.error(error instanceof Error && /^(PostHog returned HTTP|Project does not match)/.test(error.message)
    ? error.message : 'Could not verify PostHog retention; check connectivity and key permissions.');
  process.exitCode = 1;
}
