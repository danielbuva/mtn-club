import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { createPublicClient } from '@/lib/supabase/public'

export type RosterEntry = {
  id: string
  public_name: string
  club_title: string
}

/** The public leadership roster, cached until the roster editor writes. */
export async function getActiveRoster(): Promise<
  { ok: true; leaders: RosterEntry[] } | { ok: false }
> {
  'use cache'
  cacheTag(PUBLIC_TAGS.hosts)
  const { data, error } = await createPublicClient()
    .from('club_hosts')
    .select('id, public_name, club_title')
    .eq('is_active', true)
    .order('display_order')
    .order('public_name')
  if (error) {
    cacheLife('seconds')
    return { ok: false }
  }
  cacheLife('days')
  return { ok: true, leaders: data ?? [] }
}
