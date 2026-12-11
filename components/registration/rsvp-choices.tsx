'use client'

import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { loadRsvpChoicesAction } from '@/lib/registration/actions'
import type { TripRegistrationSnapshot } from '@/lib/registration/schema'
import { useRegistrationCommand } from '@/lib/registration/use-registration-command'
import { cn } from '@/lib/utils'
import { SignupDialog } from './signup-dialog'

type RsvpChoice = 'going' | 'maybe' | 'not_going'

export function RsvpChoices({
  tripId,
  state,
  className,
  onExpandedChange,
}: {
  tripId: string
  state?: TripRegistrationSnapshot['state']
  className?: string
  onExpandedChange?: (expanded: boolean) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [snapshot, setSnapshot] = useState<TripRegistrationSnapshot | null>(
    null,
  )
  const [optimisticState, setOptimisticState] = useState(state)
  const [loadError, setLoadError] = useState('')
  const [loading, startLoading] = useTransition()
  const { run, pending, message } = useRegistrationCommand(tripId)
  const snapshotRequest = useRef<Promise<TripRegistrationSnapshot> | null>(null)
  // Mirrors `queued` so a pending choice can see that it was dropped.
  const queuedRef = useRef<RsvpChoice | null>(null)
  const [queued, setQueued] = useState<RsvpChoice | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const router = useRouter()
  const busy = loading || pending
  const displayState = optimisticState ?? state
  const label =
    displayState === 'maybe'
      ? 'Maybe'
      : displayState === 'cancelled'
        ? 'Not going'
        : 'RSVP'

  const expand = () => {
    setExpanded(true)
    onExpandedChange?.(true)
    setLoadError('')
    const request = loadRsvpChoicesAction(tripId)
    snapshotRequest.current = request
    startLoading(async () => {
      try {
        setSnapshot(await request)
      } catch {
        setLoadError('Couldn’t load RSVP options. Close and try again.')
      }
    })
  }
  const collapse = () => {
    queuedRef.current = null
    setQueued(null)
    setExpanded(false)
    onExpandedChange?.(false)
    requestAnimationFrame(() => trigger.current?.focus())
  }
  const choose = async (choice: RsvpChoice) => {
    // The trip's current revision may still be loading. Hold the choice until
    // it arrives instead of making the reader wait to tap; closing drops it.
    queuedRef.current = choice
    setQueued(choice)
    const current = await snapshotRequest.current?.catch(() => null)
    if (queuedRef.current !== choice) return
    queuedRef.current = null
    setQueued(null)
    if (!current) return
    if (!current.authenticated) {
      router.push(
        `/auth/login?returnTo=${encodeURIComponent(`/trips/${tripId}/rsvp`)}`,
      )
      return
    }
    if (choice === 'going') {
      setSnapshot(current)
      setExpanded(false)
      onExpandedChange?.(false)
      setDialogOpen(true)
      return
    }
    const previousState = displayState
    setOptimisticState(choice === 'maybe' ? 'maybe' : 'cancelled')
    collapse()
    run(
      {
        command: choice === 'maybe' ? 'set_maybe' : 'set_not_going',
        expectedRevision: current.revision,
        data: {},
      },
      saved => {
        setSnapshot(saved)
      },
      () => setOptimisticState(previousState),
    )
  }
  const clearChoice = () => {
    if (
      !snapshot ||
      !snapshot.authenticated ||
      busy ||
      !['maybe', 'cancelled'].includes(displayState ?? '')
    ) {
      collapse()
      return
    }
    const previousState = displayState
    setOptimisticState('none')
    collapse()
    run(
      {
        command: 'clear_choice',
        expectedRevision: snapshot.revision,
        data: {},
      },
      current => setSnapshot(current),
      () => setOptimisticState(previousState),
    )
  }

  return (
    <div className="w-full" data-rsvp-controls>
      <div className="flex items-center gap-1">
        {expanded ? (
          <fieldset
            id={id}
            className="flex min-w-0 flex-1 items-center gap-1"
            disabled={pending || queued !== null || loadError !== ''}
            aria-busy={busy || queued !== null}
          >
            <legend className="sr-only">Your RSVP</legend>
            <Button
              type="button"
              variant="outline"
              className="h-8 flex-1 px-2 text-xs"
              aria-pressed={
                queued ? queued === 'not_going' : displayState === 'cancelled'
              }
              onClick={() => choose('not_going')}
            >
              Not going
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-8 flex-1 px-2 text-xs"
              aria-pressed={
                queued ? queued === 'maybe' : displayState === 'maybe'
              }
              onClick={() => choose('maybe')}
            >
              Maybe
            </Button>
            <Button
              type="button"
              className="h-8 flex-1 px-2 text-xs"
              onClick={() => choose('going')}
            >
              Going
            </Button>
          </fieldset>
        ) : (
          <Button
            ref={trigger}
            type="button"
            className={cn('w-full', className)}
            size="sm"
            disabled={busy}
            aria-expanded={false}
            aria-controls={id}
            onClick={expand}
          >
            {label}
          </Button>
        )}
        {expanded ? (
          <Button
            type="button"
            variant="ghost"
            className="h-8 w-8 shrink-0 p-0"
            aria-label="Close RSVP options"
            onClick={clearChoice}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      {loadError || message ? (
        <output
          className={
            expanded ? 'block text-xs text-muted-foreground' : 'sr-only'
          }
          aria-live="polite"
        >
          {loadError || message}
        </output>
      ) : null}
      {snapshot ? (
        <SignupDialog
          snapshot={snapshot}
          open={dialogOpen}
          onOpenChange={open => {
            setDialogOpen(open)
            if (!open) collapse()
          }}
          onStarted={later => {
            collapse()
            if (!later) router.push(`/trips/${tripId}/rsvp`)
          }}
        />
      ) : null}
    </div>
  )
}
