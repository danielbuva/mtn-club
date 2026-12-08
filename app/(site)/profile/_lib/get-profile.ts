import { redirect } from 'next/navigation'
import { cache } from 'react'
import { getRequestUser } from '@/lib/auth/request-user'
import { fetchProfile } from '@/lib/profile/queries'
import { createClient } from '@/lib/supabase/server'

export const getProfileOrRedirect = cache(async () => {
  const [supabase, user] = await Promise.all([createClient(), getRequestUser()])
  const result = await fetchProfile(supabase, user)

  if (!result.userId) {
    redirect('/auth/login?returnTo=/profile/user/account')
  }

  return { ...result, userId: result.userId }
})
