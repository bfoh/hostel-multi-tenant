import 'server-only'
import { cookies } from 'next/headers'

/**
 * Presentation only, never an access check: does this browser carry a
 * Supabase session cookie? Status pages use it to show signed-in owners the
 * teal owner frame instead of the public one. Nothing is verified or fetched.
 */
export async function looksSignedIn(): Promise<boolean> {
  return (await cookies())
    .getAll()
    .some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value.length > 0)
}
