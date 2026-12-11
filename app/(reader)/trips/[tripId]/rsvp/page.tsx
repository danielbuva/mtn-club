import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import {
  GuardianPanelSkeleton,
  GuardianTripPanel,
} from '@/components/guardian/guardian-trip-panel'
import { RegistrationSkeleton } from '@/components/registration/page-shell'
import { RegistrationForm } from '@/components/registration/registration-form'
import { completeProfileHref, needsProfileName } from '@/lib/auth/profile-name'
import { getRequestUser } from '@/lib/auth/request-user'
import { getRegistration } from '@/lib/registration/server'
import { createClient } from '@/lib/supabase/server'

async function RegistrationContent({
  params,
}: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const db = await createClient()
  const user = await getRequestUser()
  if (!user)
    redirect(
      `/auth/login?returnTo=${encodeURIComponent(`/trips/${tripId}/rsvp`)}`,
    )
  // Load both together; a missing name still redirects before the form or a
  // registration error is shown.
  const [nameMissing, registration] = await Promise.allSettled([
    needsProfileName(db, user),
    getRegistration(tripId),
  ])
  if (nameMissing.status === 'rejected') throw nameMissing.reason
  if (nameMissing.value) redirect(completeProfileHref(`/trips/${tripId}/rsvp`))
  if (registration.status === 'rejected') throw registration.reason
  const snapshot = registration.value
  return (
    <div className="space-y-10">
      {snapshot.ageAdult === false &&
      snapshot.annualWaiver &&
      snapshot.waiverRequired ? (
        <Suspense fallback={<GuardianPanelSkeleton />}>
          <GuardianTripPanel tripId={tripId} />
        </Suspense>
      ) : null}
      <RegistrationForm key={snapshot.tripId} snapshot={snapshot} />
    </div>
  )
}
export default function RegistrationPage({
  params,
}: {
  params: Promise<{ tripId: string }>
}) {
  return (
    <main
      data-guided-form
      className="mx-auto min-h-screen max-w-2xl px-5 py-8 text-foreground md:py-12"
    >
      <Suspense fallback={<RegistrationSkeleton />}>
        <RegistrationContent params={params} />
      </Suspense>
    </main>
  )
}
