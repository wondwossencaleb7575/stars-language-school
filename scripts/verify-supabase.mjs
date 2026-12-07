#!/usr/bin/env node
/**
 * Stars Language School — READ-ONLY security and setup checks for a Supabase project.
 *
 *   SUPABASE_PUBLISHABLE_KEY=... node scripts/verify-supabase.mjs --url https://<ref>.supabase.co --site-url https://<site>
 *
 * Usually run through `npm run hosted -- verify <env>` (hosted) or `npm run hosted -- rehearse` (local).
 *
 * It acts as an anonymous VISITOR, using only the publishable key, which is public by design:
 * no secret key, no password, no sign-up. It changes nothing: every write probe sends data
 * that breaks the table's own rules, so even a wrongly-allowed write would be rejected by the
 * database. The probe tells "permission denied" (good) apart from "permission granted" (bad).
 *
 * Exit code 0 when every check passes, 1 otherwise.
 */
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    'site-url': { type: 'string' },
    local: { type: 'boolean', default: false },
  },
});

const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const base = (args.url ?? '').replace(/\/+$/, '');
if (!base || !key) {
  console.error('Usage: SUPABASE_PUBLISHABLE_KEY=<publishable key> node scripts/verify-supabase.mjs --url <project url> [--site-url <website>] [--local]');
  process.exit(2);
}
if (!args.local && !base.startsWith('https://')) {
  console.error('The project URL must use https:// (pass --local only for the local stack).');
  process.exit(2);
}
if (/^sb_secret_/.test(key) || roleOf(key) === 'service_role') {
  console.error('Refusing to run with a SECRET key. Use the publishable (anon) key: these checks act as a visitor.');
  process.exit(2);
}

function roleOf(jwt) {
  try {
    return JSON.parse(Buffer.from(jwt.split('.')[1] ?? '', 'base64url').toString()).role;
  } catch {
    return undefined;
  }
}

const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function call(path, { method = 'GET', body, extraHeaders = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  return { status: res.status, json, text };
}

const results = [];
async function check(group, name, fn) {
  try {
    const outcome = await fn();
    const ok = outcome === true || outcome?.ok === true;
    results.push({ group, name, ok, note: typeof outcome === 'object' ? outcome.note : undefined, warn: outcome?.warn });
  } catch (error) {
    results.push({ group, name, ok: false, note: `request failed: ${error.message}` });
  }
}

/** A visitor read that must return nothing: refused, or an empty list. */
async function noRows(path) {
  const r = await call(path);
  if (r.status === 200) return Array.isArray(r.json) && r.json.length === 0 ? { ok: true, note: 'empty' } : { ok: false, note: `returned ${r.json?.length ?? '?'} row(s)` };
  return { ok: r.status === 401 || r.status === 403, note: `refused (${r.status})` };
}

/** A visitor write that must be refused for lack of permission (code 42501). The payload breaks constraints, so nothing can be stored. */
async function writeRefused(path, body, method = 'POST') {
  const r = await call(path, { method, body, extraHeaders: { Prefer: 'return=minimal' } });
  const code = r.json?.code;
  if (code === '42501') return { ok: true, note: 'permission denied' };
  if (r.status === 401 || r.status === 403) return { ok: true, note: `refused (${r.status})` };
  return { ok: false, note: `NOT refused for lack of permission (status ${r.status}${code ? `, code ${code}` : ''})` };
}

// ---------------------------------------------------------------- services
await check('Services', 'Auth is reachable', async () => (await call('/auth/v1/health')).status === 200);
await check('Services', 'Data API is reachable', async () => (await call('/rest/v1/courses?select=id&limit=1')).status === 200);
await check('Services', 'Phase 2 migration is applied (FAQ, course search)', async () => {
  const faq = await call('/rest/v1/faq_items?select=id&limit=1');
  const search = await call('/rest/v1/rpc/search_published_courses', { method: 'POST', body: {} });
  return { ok: faq.status === 200 && search.status === 200, note: `faq ${faq.status}, search ${search.status}` };
});

// ---------------------------------------------------------------- auth
const settings = await call('/auth/v1/settings');
const s = settings.json ?? {};
await check('Auth', 'Email sign-up is open', async () => s.external?.email === true && s.disable_signup === false);
await check('Auth', 'Email confirmation is required before sign-in', async () => s.mailer_autoconfirm === false);
await check('Auth', 'Anonymous sign-ins are off', async () => s.external?.anonymous_users !== true);
await check('Auth', 'Phone sign-up is off', async () => s.external?.phone !== true);
await check('Auth', 'No other sign-in providers are on', async () => {
  const others = Object.entries(s.external ?? {})
    .filter(([name, on]) => on === true && !['email'].includes(name))
    .map(([name]) => name);
  return { ok: others.length === 0, note: others.length ? `enabled: ${others.join(', ')}` : undefined };
});

// ---------------------------------------------------------------- data api exposure
await check('Data API', 'The private schema is not exposed', async () => {
  const r = await call('/rest/v1/rate_limits?select=bucket&limit=1', { extraHeaders: { 'Accept-Profile': 'private' } });
  return { ok: r.status !== 200, note: r.json?.code ?? String(r.status) };
});
await check('Data API', 'Visitors see published courses only', () => noRows('/rest/v1/courses?select=id&status=neq.published&limit=1'));
await check('Data API', 'Visitors see public, active plans only', () => noRows('/rest/v1/subscription_plans?select=id&or=(is_public.eq.false,is_active.eq.false)&limit=1'));
await check('Data API', 'Visitors see public settings only', () => noRows('/rest/v1/platform_settings?select=key&is_public=eq.false&limit=1'));
await check('Data API', 'Locked lesson text is hidden from visitors', () =>
  noRows('/rest/v1/lesson_contents?select=lesson_id,lessons!inner(is_preview)&lessons.is_preview=eq.false&limit=1'),
);
for (const table of [
  'profiles',
  'user_roles',
  'course_enrollments',
  'subscriptions',
  'subscription_periods',
  'payments',
  'payment_events',
  'refunds',
  'webhook_events',
  'contact_messages',
  'admin_audit_logs',
  'notifications',
  'video_watch_history',
  'learning_progress',
  'videos',
]) {
  await check('Data API', `Visitors cannot read ${table}`, () => noRows(`/rest/v1/${table}?select=*&limit=1`));
}

// ---------------------------------------------------------------- functions
await check('Functions', 'Course search is open to visitors', async () => {
  const r = await call('/rest/v1/rpc/search_published_courses', { method: 'POST', body: { p_query: 'a' } });
  return r.status === 200 && Array.isArray(r.json);
});
await check('Functions', 'Visitors cannot use the rate-limit counter', () =>
  writeRefused('/rest/v1/rpc/consume_rate_limit', { p_bucket: 'probe:verifyverifyverifyverify', p_limit: 0, p_window_seconds: 0 }),
);
await check('Functions', 'Visitors cannot enroll', () => writeRefused('/rest/v1/rpc/enroll_in_course', { p_course_id: randomUUID() }));
await check('Functions', 'Visitors cannot query course access', () => writeRefused('/rest/v1/rpc/my_course_access', { p_course_ids: [randomUUID()] }));

// ---------------------------------------------------------------- writes (payloads always violate constraints)
await check('Writes', 'Visitors cannot write contact messages directly', () => writeRefused('/rest/v1/contact_messages', { name: '', email: 'x', message: '' }));
await check('Writes', 'Visitors cannot create courses', () => writeRefused('/rest/v1/courses', { slug: '', title: '' }));
await check('Writes', 'Visitors cannot grant roles', () => writeRefused('/rest/v1/user_roles', { user_id: randomUUID(), role_code: '' }));
await check('Writes', 'Visitors cannot enroll directly', () => writeRefused('/rest/v1/course_enrollments', { user_id: randomUUID(), course_id: randomUUID(), status: '' }));
await check('Writes', 'Visitors cannot change profiles', () => writeRefused(`/rest/v1/profiles?id=eq.${randomUUID()}`, { full_name: '' }, 'PATCH'));
await check('Writes', 'Visitors cannot change settings', () => writeRefused('/rest/v1/platform_settings?key=eq.__probe__', { description: '' }, 'PATCH'));

// ---------------------------------------------------------------- storage
await check('Storage', 'course-media is a public bucket', async () => {
  const r = await call(`/storage/v1/object/public/course-media/__verify__/${randomUUID()}.png`);
  return { ok: r.json?.code === 'NoSuchKey', note: r.json?.code ?? String(r.status) };
});
await check('Storage', 'Profile pictures are not publicly readable', async () => {
  // A private bucket answers "NoSuchBucket" on the public route. Storage sometimes answers
  // "NoSuchKey" for a missing object in a private bucket (seen ~1 in 6 with storage-api
  // v1.103, while an existing private file was refused 150/150), so ask a few times: one
  // "NoSuchBucket" proves the bucket is not public; any 200 is a failure.
  for (let attempt = 0; attempt < 8; attempt++) {
    const r = await call(`/storage/v1/object/public/avatars/__verify__/${randomUUID()}.png`);
    if (r.status === 200) return { ok: false, note: 'served publicly' };
    if (r.json?.code === 'NoSuchBucket') return { ok: true };
  }
  return { ok: false, note: 'the avatars bucket answers like a public bucket' };
});
await check('Storage', 'Visitors cannot list profile pictures', async () => {
  const r = await call('/storage/v1/object/list/avatars', { method: 'POST', body: { prefix: '', limit: 1 } });
  if (r.status === 200) return { ok: Array.isArray(r.json) && r.json.length === 0, note: 'empty' };
  return { ok: r.status >= 400, note: `refused (${r.status})` };
});

// ---------------------------------------------------------------- website (informational)
if (args['site-url']) {
  await check('Website', `${args['site-url']} answers`, async () => {
    try {
      const r = await fetch(args['site-url'], { redirect: 'manual', signal: AbortSignal.timeout(15000) });
      return { ok: true, warn: r.status >= 400 ? `status ${r.status}` : undefined, note: `status ${r.status}` };
    } catch (error) {
      return { ok: true, warn: `not reachable yet (${error.cause?.code ?? error.message})` };
    }
  });
}

// ---------------------------------------------------------------- report
let group = '';
for (const r of results) {
  if (r.group !== group) {
    group = r.group;
    console.log(`\n${group}`);
  }
  const mark = !r.ok ? '✗' : r.warn ? '!' : '✓';
  const extra = r.warn ? ` (${r.warn})` : r.note && !r.ok ? ` (${r.note})` : '';
  console.log(`  ${mark} ${r.name}${extra}`);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed against ${base}`);
if (failed.length) {
  console.log('Do not open the website to students until every check passes (docs/GO_LIVE_RUNBOOK.md).');
  process.exit(1);
}
