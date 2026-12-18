import { Loader2 } from 'lucide-react'
import { PasswordInput } from '@/components/ui/password-input'
import {
  AuthAlert,
  AuthHeading,
  AuthPage,
  authInputClass,
  authLabelClass,
  authPasswordToggleClass,
  authPrimaryButtonClass,
} from '@/components/auth/auth-ui'

/**
 * The /auth/set-password screen, presentation only. The page owns the
 * session check, validation and the password update; this just draws it
 * (so the design preview can show it without a real invite session).
 */
export function SetPasswordView({
  email,
  password,
  confirm,
  error,
  busy,
  onPassword,
  onConfirm,
  onSubmit,
}: {
  email: string
  password: string
  confirm: string
  error: string
  busy: boolean
  onPassword: (v: string) => void
  onConfirm: (v: string) => void
  onSubmit: (e: React.FormEvent) => void
}) {
  return (
    <AuthPage>
      <div className="space-y-6">
        <AuthHeading
          title="Choose a password for your account"
          subtitle={
            <>
              You’re signed in as{' '}
              <strong className="font-semibold text-bd-ink [overflow-wrap:anywhere]">{email}</strong>. Choose a
              password so you can sign in with it next time.
            </>
          }
        />

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="password" className={`${authLabelClass} mb-2`}>New password</label>
            <PasswordInput
              buttonClassName={authPasswordToggleClass}
              id="password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={e => onPassword(e.target.value)}
              aria-describedby="password-hint"
              className={authInputClass}
            />
            <p id="password-hint" className="mt-2 text-[14px] leading-snug text-bd-slate">
              At least 8 characters, with one uppercase letter and one number.
            </p>
          </div>

          <div>
            <label htmlFor="confirm" className={`${authLabelClass} mb-2`}>Confirm password</label>
            <PasswordInput
              buttonClassName={authPasswordToggleClass}
              id="confirm"
              autoComplete="new-password"
              value={confirm}
              onChange={e => onConfirm(e.target.value)}
              className={authInputClass}
            />
          </div>

          {error && <AuthAlert>{error}</AuthAlert>}

          <button type="submit" disabled={busy} className={authPrimaryButtonClass}>
            {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {busy ? 'Saving…' : 'Save password and continue'}
          </button>
        </form>
      </div>
    </AuthPage>
  )
}
