import type { SupabaseClient } from '@supabase/supabase-js'
import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { eventToCalendarTrip } from '@/lib/events/mappers'
import {
  fetchOfficialTrips,
  fetchPublicHostsByTrip,
} from '@/lib/events/queries'
import type { CalendarTrip } from '@/lib/events/types'
import { createPublicClient } from '@/lib/supabase/public'
import type { Database } from '@/lib/supabase/types'

export async function getOfficialSchedule(
  client: SupabaseClient<Database>,
): Promise<CalendarTrip[]> {
  const events = await fetchOfficialTrips(client)
  const hostsByTrip = await fetchPublicHostsByTrip(
    client,
    events.map(event => event.id),
  )
  return events.map(event => ({
    ...eventToCalendarTrip(event),
    hosts: hostsByTrip.get(event.id) ?? [],
  }))
}

/**
 * The public official schedule, shared by every visitor. Trip and roster edits
 * expire it; `minutes` keeps clock-dependent status current without a write.
 */
export async function getOfficialScheduleCached(): Promise<
  { ok: true; trips: CalendarTrip[] } | { ok: false }
> {
  'use cache'
  cacheTag(PUBLIC_TAGS.trips, PUBLIC_TAGS.hosts)
  try {
    const trips = await getOfficialSchedule(createPublicClient())
    cacheLife('minutes')
    return { ok: true, trips }
  } catch (error) {
    console.error('Official trip schedule unavailable.', error)
    cacheLife('seconds')
    return { ok: false }
  }
}
