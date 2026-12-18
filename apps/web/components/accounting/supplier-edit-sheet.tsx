'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { Supplier } from '@/lib/data/suppliers'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { SupplierForm } from '@/components/accounting/supplier-form'

/** "Edit details" button that opens the supplier form in a side panel. */
export function SupplierEditSheet({
  supplier,
  expenseAccounts,
}: {
  supplier: Supplier
  expenseAccounts: { id: string; code: string; name: string }[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" leadingIcon={<Pencil />}>Edit details</Button>
      </SheetTrigger>
      <SheetContent side="responsive" title="Edit supplier" description={supplier.name} className="sm:max-w-xl">
        <SupplierForm
          variant="sheet"
          initial={supplier}
          expenseAccounts={expenseAccounts}
          onSaved={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
