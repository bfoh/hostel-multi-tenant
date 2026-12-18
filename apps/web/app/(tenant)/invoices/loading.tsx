import { ListPageLoading } from '@/components/payments/list-loading'

export default function Loading() {
  return <ListPageLoading label="invoices" stats={4} columns={6} tabs={true} />
}
