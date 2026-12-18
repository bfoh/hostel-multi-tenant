import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { IdVerificationClient } from '@/components/occupants/id-verification-client'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'ID checks' }

export default async function IdVerificationPage() {
  const supabase = await createTenantAdminClientFromHeaders()

  // Occupants with docs but not yet verified
  const { data: pending } = await supabase
    .from('occupants')
    .select(`
      id, first_name, last_name, phone, email, photo_url,
      student_id, id_verified, id_verified_at, id_rejection_notes,
      occupant_documents(id, document_type, file_url, created_at)
    `)
    .eq('id_verified' as any, false)
    .order('created_at', { ascending: false })

  const withDocs = ((pending ?? []) as any[]).filter((o) => {
    const docs = Array.isArray(o.occupant_documents) ? o.occupant_documents : []
    return docs.length > 0
  })

  const { data: recentReviews } = await supabase
    .from('id_verification_reviews')
    .select('*, occupants(first_name, last_name)')
    .order('created_at', { ascending: false })
    .limit(20)

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Occupants', href: '/occupants' }, { label: 'ID checks' }]}
        title="ID checks"
        description={withDocs.length
          ? `${withDocs.length} ${withDocs.length === 1 ? 'occupant has' : 'occupants have'} uploaded an ID to check.`
          : 'Check the IDs occupants upload before you mark them verified.'}
      />
      <IdVerificationClient initialQueue={withDocs as any[]} recentReviews={(recentReviews ?? []) as any} />
    </>
  )
}
