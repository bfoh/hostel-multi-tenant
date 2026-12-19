import { landingPlace } from '@/app/browse/landing'

/** Hostels in one town or region (see app/browse/landing.tsx). */
const { generateMetadata, Page } = landingPlace('hostel')
export { generateMetadata }
export default Page
