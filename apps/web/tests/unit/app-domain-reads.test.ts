import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { bareRootDomain } from '@/lib/tenant/host-classification'

// The live domain setting carries "https://", so a link built straight from
// it came out as "amp-lodge.https://gh-hostels.com" (the trial-ended email).
// Every read must strip it: through bareRootDomain, or inline within 3 lines.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'node_modules' ? [] : sourceFiles(full)
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })
}

describe('domain setting reads', () => {
  it('strips the protocol from the setting', () => {
    expect(bareRootDomain('https://gh-hostels.com/')).toBe('gh-hostels.com')
    expect(`https://amp-lodge.${bareRootDomain('https://gh-hostels.com')}/settings/billing`)
      .toBe('https://amp-lodge.gh-hostels.com/settings/billing')
  })

  it('never uses the raw setting to build a link or host', () => {
    const root = join(__dirname, '../..')
    const raw: string[] = []
    for (const file of [...sourceFiles(join(root, 'app')), ...sourceFiles(join(root, 'lib')), ...sourceFiles(join(root, 'components')), join(root, 'middleware.ts')]) {
      if (file.endsWith('host-classification.ts')) continue
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, i) => {
        if (!/process\.env\.(NEXT_PUBLIC_)?APP_DOMAIN\b/.test(line) || /^\s*(\/\/|\*)/.test(line)) return
        const near = lines.slice(i, i + 3).join('\n')
        if (/bareRootDomain|platformDomainEnv|classifyHost|replace\(\/\^https/.test(near)) return
        raw.push(`${file.slice(root.length + 1)}:${i + 1}`)
      })
    }
    expect(raw).toEqual([])
  })
})
