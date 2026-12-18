#!/usr/bin/env node
/**
 * Tenant-scoping audit — fails CI when a tenant-scoped table is queried
 * through the raw `createAdminClient()` without an explicit `.eq('tenant_id', …)`
 * filter or migration to `createTenantAdminClient()`.
 *
 * The rule:
 *   For every `.from('TABLE')` call in a file that imports
 *   `createAdminClient`, the next 800 characters must contain either
 *     • `.eq('tenant_id', …)`
 *     • the call sits in the `CROSS_TENANT_TABLES` allow-list
 *     • the file path matches a `SAFE_BY_DESIGN` prefix (cron, public,
 *       webhook, admin-overview etc.)
 *     • the surrounding scope uses the `createTenantAdminClient` wrapper.
 *
 * Findings outside that allow-list cause the script to exit non-zero so the
 * change must either filter explicitly or switch to the scoped wrapper
 * before it can land.
 *
 * KNOWN LIMITATIONS (read this before trusting a clean run as proof of
 * tenant isolation — it isn't, on its own):
 *
 *   1. Text-window heuristic, not an AST. "Does `.eq('tenant_id'` appear
 *      within 800 characters" and "which client construction is nearest
 *      going backwards" are both string-proximity guesses, not real
 *      variable/scope tracking. A file with more than one client instance
 *      can fool the "which client does this .from() belong to" check in
 *      either direction — a false positive (safe code flagged) or, more
 *      importantly, a false negative (unsafe code missed).
 *   2. `.rpc()` and `.storage` calls are never scoped by this script or by
 *      `createTenantAdminClient` — both pass them straight through by
 *      design (see lib/supabase/tenant-admin.ts's own comment on this).
 *      Any SECURITY DEFINER Postgres function called via `.rpc()` is
 *      trusted to enforce its own tenant check internally. This script
 *      does not verify that — see scripts/audit-function-grants.mjs, which
 *      checks a different but related thing: whether such a function is
 *      even reachable by a role other than service_role in the first
 *      place. Neither script confirms the function's *internal* logic
 *      actually scopes correctly by whatever ID it's given.
 *   3. Joined/nested selects (`.from('a').select('*, b(*)')`) only get the
 *      top-level table's tenant_id filter checked; a joined table is only
 *      actually tenant-safe if its foreign-key relationship structurally
 *      guarantees same-tenant rows, which this script doesn't verify.
 *
 * Usage:
 *   node apps/web/scripts/audit-tenant-scoping.mjs       # from repo root
 *   npm --workspace @gh-hostels/web run audit:tenant-scoping
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'

// Resolve from this script's location so it works regardless of CWD.
const WEB_ROOT  = new URL('..', import.meta.url).pathname
const REPO_ROOT = new URL('../../..', import.meta.url).pathname

// Each root is scanned independently; `label` becomes the prefix on
// reported paths (and what SAFE_BY_DESIGN_PREFIXES below is matched
// against), so entries written before this script scanned `packages/`
// (all of the form 'app/...' or 'lib/...') keep working unchanged.
const SCAN_ROOTS = [
  { dir: join(WEB_ROOT, 'app'), label: 'app' },
  { dir: join(WEB_ROOT, 'lib'), label: 'lib' },
  // Shared packages that could touch Supabase directly.
  { dir: join(REPO_ROOT, 'packages/ui/src'),     label: 'packages/ui/src' },
]

const CROSS_TENANT_TABLES = new Set([
  'tenants',
  'tenant_members',
  'platform_admins',
  'plans',
  'subscription_plans',
  'paystack_subscription_plans',
  'tenant_subscriptions',
  // Platform-level Paystack plan-code catalog (migration 123) — keyed by
  // (business_type, tier, billing_interval), not by tenant. RLS locks it to
  // service role only (same pattern as platform_admins above).
  'platform_plans',
])

const SAFE_BY_DESIGN_PREFIXES = [
  // Beddilo Connect: the API key lookup (by its hash) is what finds the
  // tenant; the request log writes the tenant_id that lookup returned.
  'lib/connect/auth.ts',
  // Cron (webhook-deliveries): unacknowledged bookings across properties,
  // and the request log's 30-day cleanup.
  'lib/connect/ack-alerts.ts',
  // Platform super-admin — cross-tenant by design
  'app/(admin)/admin/page.tsx',
  // Cron jobs iterate over every tenant
  'app/api/cron/',
  // Auth bootstrap — keyed on globally-unique user_id
  'app/auth/callback/route.ts',
  // Account deletion — the signed-in person's own rows in every property
  // they belong to, keyed on their user_id (App Store / Play requirement)
  'app/api/account/delete/route.ts',
  // Occupant portal layout — looks up tenant from user_id (single record)
  'app/(occupant-portal)/layout.tsx',
  // Paystack callbacks/webhooks — tenant resolved from event payload or
  // user_id bootstrap before switching to scoped client
  'app/api/occupant/pay/callback/route.ts',
  'app/api/payments/paystack/webhook/route.ts',
  // Slug-resolved public surfaces
  'app/api/public/',
  // Public marketplace reads across listed properties only: free beds for
  // tenant ids the directory already filtered to listed properties, and
  // approved, featured reviews of listed properties. See the file's header.
  'lib/marketplace-public.ts',
  // Guest-safe seasonal prices and discounts, always filtered with
  // .in('tenant_id', ids) for the properties the caller already resolved
  // (one property, or the directory's listed ones).
  'lib/pricing/load-rate-overrides.ts',
  'app/(public)/checkin/',
  // Globally-keyed session lookups
  'lib/auth/occupant-session.ts',
  'lib/auth/mobile-context.ts',
  // Multi-tenant insert (each row carries its own tenant_id)
  'lib/anomaly-detector.ts',
  // Report scheduler: finds due schedules across properties, then builds
  // each report with createTenantAdminClient(schedule.tenant_id).
  'lib/reports/scheduled.ts',
  // device_push_tokens is intentionally user-scoped, not tenant-scoped —
  // a device token belongs to a person, not a hostel, and the same
  // physical device should receive pushes regardless of which tenant
  // triggered them. Its own RLS policies (migration 096) are entirely
  // auth.uid()-based; tenant_id on that table is nullable/informational.
  'lib/push/fanout.ts',
]

function* walk(dir) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return // root doesn't exist (e.g. a package with no src dir yet) — skip quietly
  }
  for (const entry of entries) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) yield* walk(full)
    else yield full
  }
}

function isScannable(file) {
  if (file.endsWith('.d.ts')) return false
  return /\.(ts|tsx)$/.test(file)
}

function findFromCalls(src) {
  const out = []
  const re = /\.from\(['"]([^'"]+)['"]\)/g
  let m
  while ((m = re.exec(src)) !== null) {
    // `.storage.from('bucket')` selects a Storage bucket, not a tenant
    // table — out of scope for this script by design (see header comment
    // #2), same as `.rpc()`. Previously this only "worked" by accident
    // when the storage call happened to sit far enough from the nearest
    // createAdminClient() text; once a caller uses the same admin client
    // for both, the accident stops helping, so check explicitly instead.
    const before = src.slice(Math.max(0, m.index - 40), m.index)
    if (/\.storage\s*$/.test(before)) continue
    out.push({ index: m.index, table: m[1] })
  }
  return out
}

function lineOf(src, index) {
  return src.slice(0, index).split('\n').length
}

function audit() {
  const findings = []

  for (const { dir: abs, label } of SCAN_ROOTS) {
    const files = [...walk(abs)]
    for (const fullPath of files) {
      if (!isScannable(fullPath)) continue
      const rel = label + posix.sep + relative(abs, fullPath).split(sep).join(posix.sep)
      const src = readFileSync(fullPath, 'utf8')
      if (!src.includes('createAdminClient')) continue

      for (const { index, table } of findFromCalls(src)) {
        if (CROSS_TENANT_TABLES.has(table)) continue

        const window = src.slice(index, index + 800)
        if (window.includes(".eq('tenant_id'")) continue
        if (window.includes('tenant_id=')) continue

        // Look back ~1500 chars: if the latest client construction in scope
        // is the tenant-scoped wrapper, we're safe.
        const before = src.slice(Math.max(0, index - 1500), index)
        const lastAdmin = before.lastIndexOf('createAdminClient')
        const lastTenantAdmin = before.lastIndexOf('createTenantAdminClient')
        if (lastTenantAdmin > lastAdmin) continue

        // If the file has no createAdminClient call before this point, the
        // .from() is on something else entirely (e.g. a different supabase
        // client) — skip.
        if (lastAdmin === -1) continue

        // Safe-by-design prefix?
        if (SAFE_BY_DESIGN_PREFIXES.some((p) => rel.startsWith(p))) continue

        findings.push({ file: rel, line: lineOf(src, index), table })
      }
    }
  }
  return findings
}

const findings = audit()

if (findings.length === 0) {
  console.log('✓ tenant-scoping audit: no leaks detected')
  process.exit(0)
}

console.error('✗ tenant-scoping audit failed — these queries do not scope by tenant_id:')
console.error('')
for (const f of findings) {
  console.error(`  ${f.file}:${f.line}  .from('${f.table}')`)
}
console.error('')
console.error('Fix options:')
console.error('  1. Switch the client to createTenantAdminClient(tenantId).')
console.error('  2. Add .eq(\'tenant_id\', tenantId) to the query.')
console.error('  3. If the call is legitimately cross-tenant (cron, super-admin,')
console.error('     webhook, public-slug resolved), add its path to')
console.error('     SAFE_BY_DESIGN_PREFIXES in this script with a comment.')
process.exit(1)
