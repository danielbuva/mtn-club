import type { SupabaseClient } from '@supabase/supabase-js'
import { endOfYear, startOfYear } from 'date-fns'
import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { eventToCalendarTrip } from '@/lib/events/mappers'
import {
  fetchPublicHostsByTrip,
  fetchPublicTripsInRange,
  fetchTripsInRange,
} from '@/lib/events/queries'
import type { CalendarTrip, TripTeaserDay } from '@/lib/events/types'
import { createPublicClient } from '@/lib/supabase/public'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/types'

export type ViewerKey = 'public' | 'member'

export type CalendarYearData = {
  year: number
  trips: CalendarTrip[]
  teasers: TripTeaserDay[]
}

type CalendarYearDataArgs = {
  year: number
  viewerKey: ViewerKey
}

export async function getCalendarYearData({
  year,
  viewerKey,
}: CalendarYearDataArgs): Promise<CalendarYearData> {
  // Members see trips their role may read, so their data is per request.
  // Everyone else sees the same public year, which is shared.
  return viewerKey === 'member'
    ? loadCalendarYear(year, await createClient(), 'member')
    : getPublicCalendarYear(year)
}

async function getPublicCalendarYear(year: number): Promise<CalendarYearData> {
  'use cache'
  cacheTag(PUBLIC_TAGS.trips, PUBLIC_TAGS.hosts)
  cacheLife('minutes')
  return loadCalendarYear(year, createPublicClient(), 'public')
}

async function loadCalendarYear(
  year: number,
  supabase: SupabaseClient<Database>,
  viewerKey: ViewerKey,
): Promise<CalendarYearData> {
  const range = {
    start: startOfYear(new Date(year, 0, 1)),
    end: endOfYear(new Date(year, 0, 1)),
  }

  const events = await (viewerKey === 'member'
    ? fetchTripsInRange(supabase, range)
    : fetchPublicTripsInRange(supabase, range))
  const hostsByTrip = await fetchPublicHostsByTrip(
    supabase,
    events.map(event => event.id),
  )

  return {
    year,
    trips: events.map(event => ({
      ...eventToCalendarTrip(event),
      hosts: hostsByTrip.get(event.id) ?? [],
    })),
    teasers: [],
  }
}
