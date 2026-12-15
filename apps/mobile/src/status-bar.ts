import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { onRouteChange } from './route-change'

/**
 * The app draws edge to edge, so the status bar sits on top of the page.
 * Pick dark or light icons from whatever is actually painted under it:
 * the white marketplace header needs dark icons, an owner's teal header
 * needs light ones. Re-checked after client-side navigations.
 */
export function setupStatusBarContrast(): void {
  let last: SystemBarsStyle | null = null
  const apply = () => {
    const style = isDark(colourUnderStatusBar()) ? SystemBarsStyle.Dark : SystemBarsStyle.Light
    if (style === last) return
    last = style
    void SystemBars.setStyle({ style }).catch(() => undefined)
  }
  const soon = () => window.setTimeout(apply, 120)

  apply()
  window.addEventListener('load', soon)
  onRouteChange(soon)
  // Colour-scheme changes and late-painting headers.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', soon)
  window.setTimeout(apply, 1000)
}

function colourUnderStatusBar(): string {
  let el = document.elementFromPoint(window.innerWidth / 2, 2) as Element | null
  while (el) {
    const bg = getComputedStyle(el).backgroundColor
    if (bg && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(bg)) return bg
    el = el.parentElement
  }
  return getComputedStyle(document.body ?? document.documentElement).backgroundColor || 'rgb(255,255,255)'
}

function isDark(rgb: string): boolean {
  const m = rgb.match(/\d+(\.\d+)?/g)
  if (!m || m.length < 3) return false
  const [r, g, b] = m.slice(0, 3).map(Number)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.6
}
