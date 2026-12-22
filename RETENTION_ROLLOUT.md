# Retention rollout (22 December 2026)

The chosen analytics period is **12 months on PostHog Free**, with no plan upgrade.
These changes are local source changes, not proof of production activation.

| Data | Rule | Control / current status |
| --- | --- | --- |
| PostHog events, including `chat_topic` and `$exception` | 12 months to expiry; physical deletion follows provider cleanup | Free-plan default. Live project/plan must still be verified. |
| PostHog person profiles (UUID, email) | Until account deletion or an erasure request; handle within 30 days | Separate operator deletion, including associated events. Event expiry does not remove profiles. |
| Active web conversations | Until conversation/account deletion | Needed for chat history; no inactivity-based account purge exists. |
| Deleted conversation content in `eve` | 30 days after `deleted_at`, then daily cleanup | Prepared, **disabled** until preview and approval. Keeps an empty session tombstone; does not erase runtime workflows. |
| App notification bodies, charts, content payloads and errors | 30 days after the later of expiry/send time, then daily cleanup | Prepared, **disabled**. Keeps minimal delivery state, IDs, episode/day markers and timestamps for deduplication. |
| Resend sent-email content and logs | 30 days on standard plans | Provider-managed; verify the account is not Enterprise with a custom period. Does not cover support inboxes. |
| Account, workspace, watcher records and minimal delivery metadata | While needed for the account; process erasure within 30 days | Existing manual account-erasure process; do not claim automatic deletion after inactivity. |

## Verify PostHog without changing it

Use the actual app project, not the bookmarked Grass project. The existing report script identifies
Slash as project `693413`; the verifier also checks its project key against this app's
`NEXT_PUBLIC_POSTHOG_KEY` before accepting any results.

Set `POSTHOG_PERSONAL_API_KEY` securely in the local environment (never paste it in chat or commit it).
The read-only check requires `project:read`. Then run:

```sh
node scripts/posthog-retention.mjs
```

This prints only project identity, retention settings and cleanup dates. It has **no write or deletion
path**. A non-12-month result exits with status 2: investigate the selected plan/project and correct the
policy or setting before release. Do not upgrade billing automatically or change organization-wide
retention. No personal API key was available during preparation, so the live setting is unverified.

## Preview and activate app-content cleanup

From the repository, with the intended database environment loaded:

```sh
node --import tsx scripts/retention.ts
```

Default mode returns aggregate counts only and does not modify records. Review those counts and the
database identity privately; do not print connection strings. Test the queries on a representative
staging database first, including active chats, recently deleted chats, deleted chats older than 30
days, future-expiry email jobs, old sent mail and notification deduplication after scrubbing.

Production preview and SQL integration verification were blocked by database connectivity in the
current execution environment. Unit tests cover preview safety, transactional rollback, request
authentication and the activation gate; they do not substitute for that database check.

After the owner approves the previewed irreversible cleanup, a one-time application can be run:

```sh
node --import tsx scripts/retention.ts --apply --confirm-delete-old-content
```

For scheduled operation, set `RETENTION_CLEANUP_ENABLED=true` in the intended Vercel environment,
verify the existing `CRON_SECRET` is at least 32 characters, and deploy the reviewed changes. The
daily `/api/ops/retention` job is at 02:15 UTC (07:45 IST), independent of notification delivery being
enabled. Without the flag it returns disabled and never connects to the database. Do not enable it
until the preview is reviewed. The public policy checks this same flag at request time and describes
the actual enabled/disabled state rather than claiming that an inactive job already purges content.

Check the first authenticated run for counts and failures; inspect a test account to confirm removed
content and preserved deduplication. Never expose the cron secret in a URL or browser address bar.

## Erasure requests and copies outside the cleanup scope

1. Verify the requester using their account email; record the request date and deadline. Do not put
   credentials or message bodies in the tracking record.
2. For account deletion, revoke access/connector grants and stop watchers before erasing records, so
   active sessions do not recreate data. Include MCP-owned account/connection/OTP/OAuth records and
   workspace files as well as app-owned tables; use the owning service's supported deletion path.
3. Erase web conversation copies **and the Eve workflow/runtime state**, including any archived
   outputs. The automated scrub only covers the `eve` display database, not the runtime's durable
   store or the external assistant's conversation. Verify the provider/runtime erasure path before
   treating a request as completed.
4. In PostHog, find the person by the account's internal UUID/email, delete the profile **with its
   associated events**, and verify asynchronous deletion completes. Ordinary event expiry is not
   sufficient. An analytics-only erasure request does not opt the account out of future collection;
   tell the requester that later use may create new records. There is no in-app opt-out yet.
5. Scrub app notification content/metadata belonging to the deleted account. For early deletion of
   sent emails, contact Resend through its supported erasure process with the relevant provider IDs.
   Do not delete the whole provider account/project to erase one user's data.
6. Check applicable backup/recovery windows and any documented legal hold. Keep only the records
   required for that hold and explain the reason. On restoration, reapply outstanding erasures before
   returning restored data to ordinary access. Confirm completion or remaining provider processing
   honestly; no blanket promise that every provider backup is erased within 30 days.

## Publish the policy

The policy source is `app/(v2)/(legal)/privacy/page.tsx` in **this** repository, served at
`https://app.slash.markets/privacy`. The older policy in `zap-kite-mcp` is not the matching deployed
web-app source and has not been substituted for it. Deploy the policy with the same environment flag
as the worker, verify the live page and PostHog 12-month setting, then retry OpenAI's metadata scan.
These website changes do not require a different plugin version or a new ZIP by themselves.

Provider references checked on 22 December 2026:

- https://posthog.com/docs/data/events-retention
- https://posthog.com/docs/privacy/data-storage
- https://posthog.com/docs/api/events-retention
- https://resend.com/security/gdpr
