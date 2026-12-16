import { Phone, MessageCircle, Mail } from 'lucide-react'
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
    <section aria-labelledby="rooms-heading">
      <h2 id="rooms-heading" className={headingClassName}>Choose a room</h2>
      <p className="mb-7 mt-2 max-w-2xl text-[16px] leading-relaxed text-bd-slate">
        Prices are in Ghana cedis and show how each room is billed. You pay {tenant.name} directly.
      </p>

      {categories.length === 0 ? (
        <div className="bd-panel px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold tracking-[-0.02em] text-bd-ink">
            No rooms are open for online booking right now
          </p>
          <p className="mt-1.5 text-[15px] text-bd-slate">Contact the property to ask about availability.</p>
          {(tenant.contactPhone || tenant.contactEmail) && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {tenant.contactPhone && (
                <a href={`tel:${tenant.contactPhone}`} className="bd-btn-primary bd-focus">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Call {tenant.contactPhone}
                </a>
              )}
              {tenant.contactPhone && (
                <a
                  href={whatsappHref(tenant.contactPhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bd-btn-secondary bd-focus"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  WhatsApp
                </a>
              )}
              {tenant.contactEmail && (
                <a href={`mailto:${tenant.contactEmail}`} className="bd-btn-secondary bd-focus">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Email
                </a>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <TrackView event="book_view" slug={tenant.slug} />
          <BookingFlow
            categories={categories}
            initialCategoryId={initialCategoryId}
            embedded={embedded}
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
