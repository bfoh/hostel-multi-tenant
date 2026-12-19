import { landingPlace } from '@/app/browse/landing'

/** Apartments in one town or region (see app/browse/landing.tsx). */
const { generateMetadata, Page } = landingPlace('apartment')
export { generateMetadata }
export default Page
