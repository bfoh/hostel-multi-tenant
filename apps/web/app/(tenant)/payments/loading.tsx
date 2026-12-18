import { ListPageLoading } from '@/components/payments/list-loading'

export default function Loading() {
  return <ListPageLoading label="payments" stats={4} columns={6} tabs={true} />
}
