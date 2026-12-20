import { FileText } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { DocumentLink } from '@/components/documents/document-link'

/**
 * Opens the booking's invoice PDF in a new tab. `href` is a signed document
 * address (lib/documents/link.ts), so it also opens in the phone's browser
 * from the Beddilo app.
 */
export function InvoicePdfButton({
  href,
  variant = 'secondary',
  size = 'md',
  className,
}: {
  href: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  className?: string
}) {
  return (
    <Button asChild variant={variant} size={size} leadingIcon={<FileText aria-hidden="true" />} className={className}>
      <DocumentLink href={href}>Invoice</DocumentLink>
    </Button>
  )
}
