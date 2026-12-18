import { NextResponse, type NextRequest } from 'next/server'

import { runDueReportSchedules } from '@/lib/reports/scheduled'

export const maxDuration = 60

/**
 * POST /api/report-schedules/run: sends the scheduled reports that are due.
 * The every-minute job does this on its own (migration 161); this is for a
 * manual run. Fails closed without the scheduler secret, because it emails
 * property data.
 */
export async function POST(req: NextRequest) {
  const secret =
    req.headers.get('x-cron-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json(await runDueReportSchedules({ limit: 10 }))
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
