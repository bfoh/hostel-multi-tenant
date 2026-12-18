import { ListPageLoading } from '@/components/payments/list-loading'

export default function Loading() {
  return <ListPageLoading label="bank drafts" stats={0} columns={5} tabs={false} />
}
