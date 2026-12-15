// Renders every launcher icon, splash and notification icon for Android and
// iOS from the Beddilo mark (apps/web/public/logo-mark.svg), so they can be
// regenerated after a logo change: `npm run icons`.
// Needs Playwright's Chromium (already used by the repo's tests).
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const res = join(root, 'android/app/src/main/res')
const ios = join(root, 'ios/App/App/Assets.xcassets')

const VIOLET = '#6240E3'
const PEACH = '#FDC58A'
// The "b" bed + pillow, in the mark's own 772-unit box (glyph bbox 137..596 x 98..623, centred).
const BED = 'M137 172.5A74.5 74.5 0 0 1 286 172.5V250H409.5A186.5 186.5 0 0 1 409.5 623H197A60 60 0 0 1 137 563ZM250.5 383H464.5A62.5 62.5 0 0 1 464.5 508H250.5A62.5 62.5 0 0 1 250.5 383Z'
const PILLOW = 'M241 402H310A46 46 0 0 1 310 494H241A46 46 0 0 1 241 402Z'
const CX = 366.5, CY = 360.5, GLYPH_H = 525

/** The glyph, scaled so its height is `h` (fraction of the canvas), centred. */
function glyph(h, { mono = false } = {}) {
  const s = (h * 772) / GLYPH_H
  const t = `translate(${CX} ${CY}) scale(${s}) translate(${-CX} ${-CY})`
  return `<g transform="${t}"><path fill="#fff" fill-rule="evenodd" d="${BED}"/>` +
    `<path fill="${mono ? '#fff' : PEACH}" d="${PILLOW}"/></g>`
}
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-19.5 -25.5 772 772" width="100%" height="100%">${body}</svg>`

const designs = {
  // iOS: full-bleed square, no transparency (iOS applies its own mask).
  iosIcon: svg(`<rect x="-19.5" y="-25.5" width="772" height="772" fill="${VIOLET}"/>${glyph(0.68)}`),
  // Android legacy launcher: the rounded tile, as on the website.
  legacy: svg(`<rect x="-19.5" y="-25.5" width="772" height="772" rx="174" fill="${VIOLET}"/>${glyph(0.68)}`),
  round: svg(`<circle cx="${CX}" cy="${CY}" r="386" fill="${VIOLET}"/>${glyph(0.6)}`),
  // Adaptive foreground (108dp canvas): glyph inside the 66dp safe circle.
  foreground: svg(glyph(0.444)),
  monochrome: svg(glyph(0.444, { mono: true })),
  // Status-bar notification icon: white silhouette only (Android tints it).
  notify: svg(glyph(0.86, { mono: true })),
  // Pre-Android-12 splash centrepiece and the iOS launch image.
  splashMark: svg(`<rect x="-19.5" y="-25.5" width="772" height="772" rx="174" fill="${VIOLET}"/>${glyph(0.68)}`),
}

const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {})
const page = await browser.newPage({ deviceScaleFactor: 1 })

async function render(design, size, out, { background = null, canvas = size } = {}) {
  await page.setViewportSize({ width: canvas, height: canvas })
  const bg = background ? `background:${background};` : 'background:transparent;'
  await page.setContent(
    `<html><body style="margin:0;${bg}width:${canvas}px;height:${canvas}px;display:grid;place-items:center">` +
    `<div style="width:${size}px;height:${size}px">${designs[design]}</div></body></html>`)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, await page.screenshot({ omitBackground: !background, type: 'png' }))
}

const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
for (const [d, k] of Object.entries(dens)) {
  await render('legacy', 48 * k, join(res, `mipmap-${d}/ic_launcher.png`))
  await render('round', 48 * k, join(res, `mipmap-${d}/ic_launcher_round.png`))
  await render('foreground', 108 * k, join(res, `mipmap-${d}/ic_launcher_foreground.png`))
  await render('monochrome', 108 * k, join(res, `mipmap-${d}/ic_launcher_monochrome.png`))
  await render('notify', 24 * k, join(res, `drawable-${d}/ic_stat_beddilo.png`))
}
await render('splashMark', 288, join(res, 'drawable-nodpi/splash_mark.png'))
await render('iosIcon', 1024, join(ios, 'AppIcon.appiconset/AppIcon-512@2x.png'), { background: VIOLET })
for (const n of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  await render('splashMark', 380, join(ios, 'Splash.imageset', n), { background: '#ffffff', canvas: 2732 })
}
// Play Store listing icon (512 × 512, 32-bit PNG; Play adds its own rounding).
await render('iosIcon', 512, join(root, 'store/play-icon-512.png'), { background: VIOLET })

await browser.close()
console.log('icons rendered')
