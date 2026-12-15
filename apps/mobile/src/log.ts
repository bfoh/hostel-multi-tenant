// Native consoles (logcat, Xcode) print objects as "[object Object]", so
// context is flattened to JSON.
const flat = (v: unknown): string => {
  if (v === undefined || v === '') return ''
  if (v instanceof Error) return ` ${v.name}: ${v.message}`
  try { return ' ' + JSON.stringify(v) } catch { return ' ' + String(v) }
}

export const log = {
  info:  (msg: string, ctx?: Record<string, unknown>) => console.log(`[beddilo-app] ${msg}${flat(ctx)}`),
  warn:  (msg: string, ctx?: Record<string, unknown>) => console.warn(`[beddilo-app] ${msg}${flat(ctx)}`),
  error: (msg: string, err?: unknown) => console.error(`[beddilo-app] ${msg}${flat(err)}`),
}
