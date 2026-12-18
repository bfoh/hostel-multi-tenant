import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOpenPayoutChange } from '@/lib/payouts/change'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { BrandingForm } from '@/components/settings/branding-form'
import { BankDepositForm } from '@/components/settings/bank-deposit-form'
import { getSettingsTenant, getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Branding' }
export const dynamic = 'force-dynamic'

export default async function BrandingSettingsPage() {
  const tenant = await getSettingsTenant()
  const { isHotel } = await getPropertyNouns()

  // Bank deposit details are owner-only. Read the role from the
  // x-tenant-role request header injected by middleware.
  const callerRole = (await headers()).get('x-tenant-role')
  const canEditBank = callerRole === 'owner'
  const pendingBankTransfer = tenant
    ? await getOpenPayoutChange(createAdminClient() as any, tenant.id, 'bank_transfer').catch(() => null)
    : null

  return (
    <>
      <PageHeader
        title="Branding"
        description="Your logo and colours on invoices and your booking page, and the bank details guests can pay into."
      />
      {!tenant ? (
        <Alert tone="danger" title="We couldn’t load your settings">Refresh the page to try again.</Alert>
      ) : (
        <div className="flex flex-col gap-6">
          <BrandingForm tenant={tenant} isHotel={isHotel} />

          {tenant.paystack_subaccount_code && !tenant.bank_name && (
            <Alert tone="info">Add bank deposit details to give residents a second way to pay.</Alert>
          )}

          <BankDepositForm
            tenantId={tenant.id}
            initial={{
              bank_name:             tenant.bank_name             ?? null,
              bank_branch:           tenant.bank_branch           ?? null,
              bank_account_name:     tenant.bank_account_name     ?? null,
              bank_account_number:   tenant.bank_account_number   ?? null,
              bank_swift_code:       tenant.bank_swift_code       ?? null,
              bank_instructions:     tenant.bank_instructions     ?? null,
              bank_deposits_enabled: tenant.bank_deposits_enabled ?? false,
            }}
            pending={pendingBankTransfer}
            waits={!!(tenant.paystack_subaccount_code || tenant.bank_account_number)}
            canEdit={canEditBank}
          />
        </div>
      )}
    </>
  )
}
