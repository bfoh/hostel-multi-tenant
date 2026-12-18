import { ListPageLoading } from '@/components/payments/list-loading'

export default function Loading() {
  return <ListPageLoading label="leave requests" stats={0} columns={5} tabs={true} />
}
