import type { SectionNavGroup } from '@/components/ui/section-nav'

/**
 * Settings sections. One rail for every settings page (rendered by
 * app/(tenant)/settings/layout.tsx). Old `/settings?tab=x` links redirect
 * to the matching route, so every existing link keeps working.
 */
export const SETTINGS_NAV: SectionNavGroup[] = [
  { items: [{ href: '/settings', label: 'All settings', exact: true }] },
  {
    label: 'Property',
    items: [
      { href: '/settings/profile', label: 'Profile' },
      { href: '/settings/branding', label: 'Branding' },
      { href: '/settings/listing', label: 'Public listing' },
      { href: '/settings/website', label: 'Website content' },
      { href: '/settings/domain', label: 'Custom domain' },
      { href: '/settings/local-guide', label: 'Local guide' },
    ],
  },
  {
    label: 'Bookings',
    items: [
      { href: '/settings/rates', label: 'Seasonal rates' },
      { href: '/settings/calendar-sync', label: 'Calendar sync' },
      { href: '/settings/widget', label: 'Booking widget' },
      { href: '/settings/self-checkin', label: 'Self check-in' },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/settings/payouts', label: 'Payouts' },
      { href: '/settings/tax', label: 'Tax and invoices' },
      { href: '/settings/billing', label: 'Plan and billing' },
    ],
  },
  {
    label: 'Messages',
    items: [
      { href: '/settings/notifications', label: 'Notifications' },
      { href: '/settings/notification-templates', label: 'Message templates' },
      { href: '/settings/digest', label: 'Daily digest' },
      { href: '/settings/ai', label: 'AI assistant' },
    ],
  },
  {
    label: 'Connections',
    items: [
      { href: '/settings/integrations', label: 'Integrations' },
      { href: '/settings/webhooks', label: 'Webhooks' },
      { href: '/settings/enquiry-webhook', label: 'Enquiry form webhook' },
    ],
  },
  {
    label: 'Account',
    items: [{ href: '/settings/security', label: 'Password and security' }],
  },
]
