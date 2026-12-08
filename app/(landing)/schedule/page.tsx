import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import {
  TripScheduleList,
  TripScheduleSkeleton,
  TripScheduleUnavailable,
} from '@/components/landing/trip-schedule-list'
import { TripSchedulePage } from '@/components/landing/trip-schedule-page'
import { getOfficialScheduleCached } from '@/lib/events/official-schedule'

export const metadata: Metadata = {
  alternates: { canonical: '/schedule' },
  title: 'Official Trip Schedule | UNLV Mountain Club',
  description:
    'See the UNLV Mountain Club weekly meetups and official trip schedule.',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: '#211D18',
}

async function TripScheduleContent() {
  const schedule = await getOfficialScheduleCached()
  return schedule.ok ? (
    <TripScheduleList trips={schedule.trips} />
  ) : (
    <TripScheduleUnavailable />
  )
}

export default function Page() {
  return (
    <TripSchedulePage>
      <Suspense fallback={<TripScheduleSkeleton />}>
        <TripScheduleContent />
      </Suspense>
    </TripSchedulePage>
  )
}
