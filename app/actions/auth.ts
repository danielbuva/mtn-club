'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { authUserTag } from '@/lib/auth/tags'
import { createClient } from '@/lib/supabase/server'

export async function signOutAction(): Promise<void> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  const userId = data.user?.id ?? null

  await supabase.auth.signOut()

  // Shared caches hold only public data, so one person signing out must not
  // purge them for everyone. Per-user entries are dropped below, and the
  // revalidation in this action clears the browser's router cache.
  if (userId) {
    revalidateTag(authUserTag(userId), 'default')
  }

  revalidatePath('/')
  revalidatePath('/profile')
  revalidatePath('/calendar')
  revalidatePath('/trips/new')
  revalidatePath('/membership')

  // Manual smoke test:
  // 1) Sign in, visit /profile and /calendar.
  // 2) Sign out, confirm redirect to / and header updates.
  // 3) Use back/forward and refresh; verify member-only UI is gone.
  redirect('/')
}
