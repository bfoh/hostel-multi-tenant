import { landingPlace } from '@/app/browse/landing'

/** Hotels in one town or region (see app/browse/landing.tsx). */
const { generateMetadata, Page } = landingPlace('hotel')
export { generateMetadata }
export default Page
