import { Phone, MessageCircle, Mail, CalendarX2 } from 'lucide-react'
import { BookingFlow } from '@/components/public/booking-flow'
import { TrackView } from '@/components/analytics/track-view'
import { whatsappHref, type BookableCategory } from '@/lib/booking/public-rooms'
import type { CheckoutMode } from '@/lib/booking/checkout-mode'

export interface BookingRoomsTenant {
  id: string
  name: string
  slug: string
  brandColor: string
  contactPhone: string | null
  contactEmail: string | null
  roommateMatching: boolean
  businessType: string | null
  checkoutMode: CheckoutMode
}

/**
 * "Choose a room": the booking flow, or — when nothing is open for online
 * booking — a clear way to reach the property instead. Used by the
 * property's own booking page and by the marketplace booking page, so a
 * guest gets the same rooms, prices and steps wherever they book.
 *
 * Actions use the --prop* colours, so wrap it in <PropertyTheme>.
 */
export function BookingRooms({
  tenant,
  categories,
  initialCategoryId,
  headingClassName,
  embedded = false,
}: {
  tenant: BookingRoomsTenant
  categories: BookableCategory[]
  initialCategoryId: string | null
  headingClassName: string
  /** Inside the booking widget on the owner's website. */
  embedded?: boolean
}) {
  return (
    <section aria-labelledby="rooms-heading" className="scroll-mt-24">
      {categories.length === 0 ? (
        <>
          <h2 id="rooms-heading" className={headingClassName}>Choose a room</h2>
          <div className="mt-6 rounded-[24px] bg-bd-lilac px-6 py-12 text-center sm:py-14">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-bd-slate ring-1 ring-bd-ink/[0.08]">
              <CalendarX2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-bd-ink">
              No rooms are open for online booking right now
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[15px] leading-relaxed text-bd-slate">
              Contact the property to ask about availability.
            </p>
            {(tenant.contactPhone || tenant.contactEmail) && (
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
                {tenant.contactPhone && (
                  <a href={`tel:${tenant.contactPhone}`} className="prop-btn prop-ring">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    Call {tenant.contactPhone}
                  </a>
                )}
                {tenant.contactPhone && (
                  <a
                    href={whatsappHref(tenant.contactPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bd-btn-secondary prop-ring"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    WhatsApp
                  </a>
                )}
                {tenant.contactEmail && (
                  <a href={`mailto:${tenant.contactEmail}`} className="bd-btn-secondary prop-ring">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Email
                  </a>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <TrackView event="book_view" slug={tenant.slug} />
          <BookingFlow
            categories={categories}
            initialCategoryId={initialCategoryId}
            embedded={embedded}
            headingClassName={headingClassName}
            tenant={{
              id: tenant.id,
              name: tenant.name,
              slug: tenant.slug,
              brandColor: tenant.brandColor,
              contactPhone: tenant.contactPhone,
              roommate_matching_enabled: tenant.roommateMatching,
              businessType: tenant.businessType,
              checkoutMode: tenant.checkoutMode,
            }}
          />
        </>
      )}
    </section>
  )
}
