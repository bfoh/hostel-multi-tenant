import { LogOut } from 'lucide-react'

/** Sign-out as a list row (a form POST, so it works without JavaScript). */
export function SignOutRow() {
  return (
    <li>
      <form action="/api/auth/signout" method="POST">
        <button
          type="submit"
          className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
        >
          <LogOut className="size-5 shrink-0 text-danger" aria-hidden="true" />
          <span className="text-[15px] font-medium leading-5 text-danger">Sign out</span>
        </button>
      </form>
    </li>
  )
}
