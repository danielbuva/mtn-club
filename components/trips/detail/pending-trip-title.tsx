'use client'

import { useParams } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { pendingTripTitle } from '@/lib/trips/pending-trip'

/** The title the reader tapped, or the placeholder on a direct visit. */
export function PendingTripTitle({ fallback }: { fallback: ReactNode }) {
  const { tripId } = useParams<{ tripId: string }>()
  const [title] = useState(() => pendingTripTitle(tripId))
  if (!title) return fallback
  return (
    <h1 className="max-w-4xl text-balance font-brand text-[2.5rem] font-bold uppercase leading-[0.95] tracking-tight md:text-6xl">
      {title}
    </h1>
  )
}
