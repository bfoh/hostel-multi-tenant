export const log = {
  info:  (msg: string, ctx?: Record<string, unknown>) => console.log(`[beddilo-app] ${msg}`, ctx ?? ''),
  warn:  (msg: string, ctx?: Record<string, unknown>) => console.warn(`[beddilo-app] ${msg}`, ctx ?? ''),
  error: (msg: string, err?: unknown) => console.error(`[beddilo-app] ${msg}`, err),
}
