/**
 * Next.js navigates between routes with history.pushState, not page
 * loads, so main.js (run once per page load) needs a hook for those.
 */
const callbacks: Array<() => void> = []
let patched = false

export function onRouteChange(cb: () => void): void {
  callbacks.push(cb)
  if (patched) return
  patched = true
  const fire = () => callbacks.forEach((fn) => fn())
  window.addEventListener('popstate', fire)
  for (const m of ['pushState', 'replaceState'] as const) {
    const original = history[m].bind(history)
    history[m] = function (this: History, ...args: Parameters<History['pushState']>) {
      original(...args)
      fire()
    }
  }
}
