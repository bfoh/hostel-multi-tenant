import Link from 'next/link'

/**
 * Quiet link to /account/delete under each "Sign out" button in the
 * mobile screens (owner, staff, resident). App Store and Google Play
 * require account deletion to be findable inside the app.
 */
export function DeleteAccountLink() {
  return (
    <Link
      href="/account/delete"
      className="mx-auto flex min-h-[44px] w-fit items-center px-3 text-sm text-text-tertiary underline decoration-border-strong underline-offset-4 transition-colors hover:text-danger"
    >
      Delete account
    </Link>
  )
}
