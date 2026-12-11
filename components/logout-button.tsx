import { signOutAction } from '@/app/actions/auth'
import { SubmitButton } from '@/components/ui/submit-button'

export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <SubmitButton>Logout</SubmitButton>
    </form>
  )
}
