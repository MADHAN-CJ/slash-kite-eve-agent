// Creates (or refreshes) the "User activity report" on the app's PostHog dashboard: one row per
// signed-in account with email, last access, chats started, Zerodha logins and what they used the
// app for (user decision 2026-12-21, so this report no longer needs the database).
//
// The row data comes from: the person property `email` (analytics.ts), the
// existing explicit events, and `chat_topic` (chat-topic.ts). The date range is the insight's own
// date filter ({filters}), so change it in PostHog, or export the table as CSV from there.
//
// Needs a PERSONAL API key (phx_…, scopes insight:write, dashboard:read, query:read) in
// POSTHOG_PERSONAL_API_KEY. Never commit it. Optional: POSTHOG_PROJECT_ID (693413),
// POSTHOG_DASHBOARD_NAME (app.slash.markets), POSTHOG_HOST (https://us.posthog.com).
// Idempotent: the insight is matched by name and updated in place.
//
//   POSTHOG_PERSONAL_API_KEY=phx_… node scripts/posthog-user-report.mjs            # create or update
//   POSTHOG_PERSONAL_API_KEY=phx_… node scripts/posthog-user-report.mjs --dry-run  # run the query, print rows

const KEY = process.env.POSTHOG_PERSONAL_API_KEY;
const PROJECT = process.env.POSTHOG_PROJECT_ID || '693413';
const DASHBOARD_NAME = process.env.POSTHOG_DASHBOARD_NAME || 'app.slash.markets';
const HOST = (process.env.POSTHOG_HOST || 'https://us.posthog.com').replace(/\/$/, '');
const DRY = process.argv.includes('--dry-run');
if (!KEY) {
  console.error('POSTHOG_PERSONAL_API_KEY is not set (a personal key, phx_…, not the project key)');
  process.exit(1);
}

const NAME = 'User activity report';
const DESCRIPTION =
  'One row per signed-in account in the selected date range. Last accessed and the counts come from real activity; ' +
  '"What they were trying to do" is the newest model-written line per chat (up to 5 chats, newest first).';

// The email is read from the `persons` table (its CURRENT value): the copy on each event is the
// value at the time of that event, so it is empty on anything before the backfill.
// `$identify` / `$set` only carry person properties (the backfill sends them for every account),
// and `chat_topic` is written by us after a turn, so none of the three count as the user being active.
const HOGQL = `
with activity as (
    select
        person_id as pid,
        max(timestamp) as last_accessed,
        countIf(event = 'chat_started') as chats_started,
        countIf(event = 'chat_message_sent') as follow_ups,
        countIf(event = 'kite_connected') as kite_logins
    from events
    where {filters} and event not in ('$identify', '$set', 'chat_topic')
    group by pid
),
chats as (
    select
        person_id as pid,
        properties.chat_id as chat_id,
        argMax(properties.topic, timestamp) as topic,
        argMax(properties.intent_summary, timestamp) as summary,
        max(timestamp) as at
    from events
    where {filters} and event = 'chat_topic'
    group by pid, chat_id
),
intents as (
    select
        pid,
        arrayStringConcat(arrayDistinct(groupArray(topic)), ', ') as topics,
        arrayStringConcat(arraySlice(arrayMap(x -> x.2, arrayReverseSort(x -> x.1, groupArray((at, summary)))), 1, 5), ' | ') as what
    from chats
    group by pid
)
select
    p.properties.email as "User",
    activity.last_accessed as "Last accessed",
    activity.chats_started as "Chats started",
    activity.follow_ups as "Follow-up messages",
    if(activity.kite_logins > 0, 'Yes', 'No') as "Kite connected in period",
    intents.topics as "Topics",
    intents.what as "What they were trying to do"
from activity
join persons p on p.id = activity.pid
left join intents on intents.pid = activity.pid
where p.properties.email is not null and p.properties.email != ''
order by activity.last_accessed desc
limit 1000`;

const source = { kind: 'HogQLQuery', query: HOGQL, filters: { dateRange: { date_from: '-7d' } } };
const query = { kind: 'DataTableNode', source };

async function api(path, init = {}) {
  const res = await fetch(`${HOST}/api/projects/${PROJECT}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} -> ${res.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const dry = await api('/query/', { method: 'POST', body: JSON.stringify({ query: source }) });
console.log(`query ok: ${dry.results.length} rows`);
if (DRY) {
  console.table(dry.results.map((r) => Object.fromEntries(r.map((v, i) => [dry.columns[i], typeof v === 'string' && v.length > 70 ? `${v.slice(0, 70)}…` : v]))));
  process.exit(0);
}

const dashboards = await api('/dashboards/?limit=300');
const dash = dashboards.results.find((d) => d.name === DASHBOARD_NAME && !d.deleted);
if (!dash) throw new Error(`Dashboard "${DASHBOARD_NAME}" not found`);

const found = await api(`/insights/?search=${encodeURIComponent(NAME)}&limit=50`);
const existing = found.results.find((i) => i.name === NAME && !i.deleted);
if (existing) {
  // Keep whatever dashboards it is already on; only make sure ours is among them.
  const dashboardIds = [...new Set([...(existing.dashboards || []), dash.id])];
  await api(`/insights/${existing.id}/`, { method: 'PATCH', body: JSON.stringify({ name: NAME, description: DESCRIPTION, query, dashboards: dashboardIds }) });
  console.log(`updated "${NAME}": ${HOST}/project/${PROJECT}/insights/${existing.short_id}`);
} else {
  const made = await api('/insights/', { method: 'POST', body: JSON.stringify({ name: NAME, description: DESCRIPTION, query, dashboards: [dash.id] }) });
  console.log(`created "${NAME}": ${HOST}/project/${PROJECT}/insights/${made.short_id}`);
}
