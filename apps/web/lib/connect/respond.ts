import { NextResponse } from 'next/server'

/**
 * Connect API responses: `{ data }` on success, `{ error: { code, message,
 * details? } }` on failure, so a PMS can branch on a stable code.
 */
export class ConnectError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
  }
}

export function connectOk(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ data }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function connectFail(status: number, code: string, message: string, details?: unknown): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

/** Read a JSON body or fail with a clear error. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    throw new ConnectError(400, 'invalid_json', 'The request body must be JSON.')
  }
}

/** A zod error as `details`: where and what. */
export function issuesOf(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  return error.issues.slice(0, 20).map((i) => ({ path: i.path.map(String).join('.'), message: i.message }))
}
