'use client'

import ConfirmDialog from './confirm-dialog'
import { clearCachedMember } from '../lib/member-cache'
import { useAuthStore } from '../lib/store'

type Props = {
  open: boolean
  onCancel: () => void
}

/** Shared sign-out confirmation used by the sidebar and the account page. */
export default function SignOutDialog({ open, onCancel }: Props) {
  const { logout } = useAuthStore()

  function signOut() {
    logout()
    localStorage.removeItem('token')
    clearCachedMember()
    window.location.assign('/features/sign_in')
  }

  return (
    <ConfirmDialog
      open={open}
      title="Sign out?"
      message="You'll need to sign in again to continue. Your remembered email stays on this device."
      confirmLabel="SIGN OUT"
      tone="danger"
      onConfirm={signOut}
      onCancel={onCancel}
    />
  )
}
