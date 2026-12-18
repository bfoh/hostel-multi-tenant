import { toast } from '@/components/ui/toaster'

/**
 * Sends a JSON save and reports whether it worked. A failed save (an error
 * reply or no connection) shows a message and returns false, so the
 * screen never shows a change that was not saved.
 */
export async function saveJson(
  url: string,
  body: unknown,
  { method = 'PATCH', what = 'the change' }: { method?: string; what?: string } = {},
): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) return true
    const data = await res.json().catch(() => null) as { error?: string } | null
    toast({ type: 'error', title: `Couldn't save ${what}`, description: data?.error ?? 'Please try again.' })
  } catch {
    toast({ type: 'error', title: `Couldn't save ${what}`, description: 'Check your connection and try again.' })
  }
  return false
}
