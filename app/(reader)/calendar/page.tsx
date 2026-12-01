import type { Metadata } from 'next'
import { CalendarPageContent } from './CalendarPageContent'

export const metadata: Metadata = {
  title: 'Event Calendar | UNLV Mountain Club',
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams?: Promise<{ month?: string }>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  return <CalendarPageContent searchParams={resolvedSearchParams} />
}
