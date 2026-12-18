import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { PayoutsForm } from '@/components/settings/payouts-form'
import { getOpenPayoutChange } from '@/lib/payouts/change'

export const metadata: Metadata = { title: 'Payouts' }
export const dynamic = 'force-dynamic'

async function getPayoutsState() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null

  const admin = createAdminClient()
  const { data } = await admin
    .from('tenants')
    .select(`
      paystack_subaccount_code,
      paystack_bank_code,
      paystack_bank_account_no,
      paystack_settlement_bank,
      paystack_account_name,
      paystack_connected_at
    `)
    .eq('id', tenantId)
    .single()

  return {
    connected:        !!data?.paystack_subaccount_code,
    subaccount_code:  data?.paystack_subaccount_code ?? null,
    bank_code:        data?.paystack_bank_code ?? null,
    account_number:   data?.paystack_bank_account_no ?? null,
    settlement_bank:  data?.paystack_settlement_bank ?? null,
    account_name:     data?.paystack_account_name ?? null,
    connected_at:     data?.paystack_connected_at ?? null,
    paystack_status:  null,
    pending:          await getOpenPayoutChange(admin as any, tenantId).catch(() => null),
  }
}

export default async function PayoutsPage() {
  const state = await getPayoutsState()
  // Display only; the API checks the role itself.
  const isManager = (await headers()).get('x-tenant-role') === 'manager'

  return (
    <>
      <PageHeader
        title="Payouts"
        description="The bank account that receives online guest and occupant payments. Paystack pays it directly; Beddilo never holds your money."
      />
      <div className="flex flex-col gap-6">
        {!state ? (
          <Alert tone="danger" title="We couldn’t load your payout settings">Refresh the page to try again.</Alert>
        ) : (
          <PayoutsForm initial={state} canEdit={!isManager} />
        )}

        <Card>
          <CardHeader>
            <CardTitle as="h2">How payouts work</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-text-secondary marker:text-text-placeholder">
              <li>You receive each guest payment minus Paystack’s processing fee (about 1.95%, capped at GH₵0.50). Beddilo takes nothing from it.</li>
              <li>MoMo (MTN, Vodafone, AirtelTigo), card and bank transfer all go to this account.</li>
              <li>Paystack pays cedi transactions into your Ghana bank account the next working day.</li>
              <li>Moving payouts to a different account takes 72 hours. Owners are told by email at once and can cancel it here.</li>
              <li>Your Beddilo subscription is billed separately, on your owner account.</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
