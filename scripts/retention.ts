import 'dotenv/config';
import { runRetention } from '../lib/server/retention';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
if (args.some(arg => !['--apply', '--confirm-delete-old-content'].includes(arg)) ||
  (apply && !args.includes('--confirm-delete-old-content'))) {
  console.error('Preview: tsx scripts/retention.ts; apply requires --apply --confirm-delete-old-content');
  process.exit(1);
}
try { console.log(JSON.stringify(await runRetention(apply), null, 2)); }
catch { console.error('Retention failed. Check database connectivity and permissions. No database detail is printed.'); process.exitCode = 1; }
