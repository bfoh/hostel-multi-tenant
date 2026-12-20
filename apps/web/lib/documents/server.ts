import { getServerTenantId } from '@/lib/auth/tenant'
import { signedDocumentPath } from '@/lib/documents/link'

/**
 * A signed document address for the current property, for pages that have
 * already checked the person may see the document. Falls back to the plain
 * address (which needs a session) when there is no property in context.
 */
export async function signedDocumentHref(path: string): Promise<string> {
  const tenantId = await getServerTenantId()
  return tenantId ? signedDocumentPath(path, tenantId) : path
}
