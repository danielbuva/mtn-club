import { cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { fetchPrimaryClubId } from '@/lib/clubs/queries'
import { createPublicClient } from '@/lib/supabase/public'

export async function getPrimaryClubIdCached(): Promise<string | null> {
  'use cache'
  cacheTag(PUBLIC_TAGS.trips)
  const supabase = createPublicClient()
  return fetchPrimaryClubId(supabase)
}
