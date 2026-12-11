'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { rememberPendingTrip } from '@/lib/trips/pending-trip'

type TripLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'onClick'> & {
  tripId: string
  title: string
}

/** A link to a trip page whose loading skeleton shows the known title. */
export function TripLink({ tripId, title, ...props }: TripLinkProps) {
  return (
    <Link
      {...props}
      href={`/trips/${tripId}`}
      onClick={() => rememberPendingTrip(tripId, title)}
    />
  )
}
