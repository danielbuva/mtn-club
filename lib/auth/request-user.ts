import 'server-only'

import type { User } from '@supabase/supabase-js'
import { connection } from 'next/server'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

/**
 * The signed-in user for the current server render, verified with Supabase
 * Auth once per request.
 *
 * Layouts, pages, and streamed widgets each need the user. Without this, every
 * one of them made its own Auth round trip. React's `cache` scopes the result
 * to one request, so a user can never see another user's result. Server
 * actions and route handlers run outside a render and still verify each call;
 * code that signs in or out must call `supabase.auth.getUser()` itself.
 */
export const getRequestUser = cache(async (): Promise<User | null> => {
  await connection()
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  return data.user
})
