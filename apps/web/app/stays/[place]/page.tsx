import { landingPlace } from '@/app/browse/landing'

/** Places to stay in one town or region (see app/browse/landing.tsx). */
const { generateMetadata, Page } = landingPlace('all')
export { generateMetadata }
export default Page
