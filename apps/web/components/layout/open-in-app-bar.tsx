import { headers } from 'next/headers'

import { createAdminClient } from '@/lib/supabase/admin'
import { isInAppUserAgent } from '@/lib/native/in-app'
import { phonePlatform } from '@/lib/native/app-link-paths'
import { OpenInAppBarClient } from './open-in-app-bar-client'
import { bareRootDomain } from '@/lib/tenant/host-classification'

/**
 * "Open in the Beddilo app" bar for a phone browser, shown only to people
 * who have the app on that kind of phone (it has registered for
 * notifications). Email links reach the site through the email service's
 * click tracking, so the phone opens them in the browser; one tap here hands
 * the page to the app.
 */
export async function OpenInAppBar({ userId }: { userId: string }) {
  const ua = (await headers()).get('user-agent')
  if (isInAppUserAgent(ua)) return null
  const platform = phonePlatform(ua)
  if (!platform) return null

  const admin = createAdminClient()
  const { data } = await (admin.from('device_push_tokens') as any)
    .select('id')
    .eq('user_id', userId)
    .eq('platform', platform)
    .limit(1)
  if (!data?.length) return null

  return <OpenInAppBarClient rootDomain={bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')} />
}
