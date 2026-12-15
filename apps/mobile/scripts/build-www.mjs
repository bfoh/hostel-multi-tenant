// Builds www/ — the few files the native shell ships itself (see
// capacitor.config.ts): main.js (bundled from src/main.ts, injected into
// every page by the native code), index.html and offline.html.
import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'www')

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

await build({
  entryPoints: [join(root, 'src/main.ts')],
  bundle: true,
  // iife, not esm: the script is injected as a plain script (WKUserScript /
  // evaluateJavascript), where top-level import/export is a syntax error.
  format: 'iife',
  target: 'es2019',
  platform: 'browser',
  minify: true,
  legalComments: 'none',
  outfile: join(out, 'main.js'),
})

for (const f of ['index.html', 'offline.html']) cpSync(join(root, 'src', f), join(out, f))
console.log('www/ built')
