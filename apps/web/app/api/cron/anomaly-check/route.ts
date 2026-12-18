import { NextResponse, type NextRequest } from 'next/server'

import { runAnomalyChecks } from '@/lib/anomaly-detector'

export const maxDuration = 60

/**
 * POST /api/cron/anomaly-check: checks every property's unusual-activity
 * rules. The every-minute job runs this every 15 minutes on its own
 * (migration 161); this is for a manual run. Fails closed without the
 * scheduler secret, because it texts owners.
 */
export async function POST(req: NextRequest) {
  const secret =
    req.headers.get('x-cron-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json({ ok: true, ...(await runAnomalyChecks()) })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
