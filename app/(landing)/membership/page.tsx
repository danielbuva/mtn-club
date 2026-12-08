import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { MembershipPage } from '@/components/membership/membership-page'
import { MembershipPageSkeleton } from '@/components/membership/membership-page-skeleton'
import { getRequestUser } from '@/lib/auth/request-user'
import { getViewer } from '@/lib/auth/viewer'
import { getMembershipAccount } from '@/lib/memberships/account'

export const metadata: Metadata = {
  alternates: { canonical: '/membership' },
  title: 'Membership | UNLV Mountain Club',
  description:
    'Learn how to sign up, send $25 membership dues through Zelle, and receive confirmation from club leadership.',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: '#F8F1DF',
}

async function MembershipContent({
  searchParams,
}: {
  searchParams: Promise<{ signedIn?: string }>
}) {
  // The account and the viewer summary both need only the verified user, so
  // they load together instead of one after the other.
  const user = await getRequestUser()
  const [viewer, account, params] = await Promise.all([
    getViewer(),
    user ? getMembershipAccount(user.id) : null,
    searchParams,
  ])
  return (
    <MembershipPage
      viewer={viewer}
      account={account}
      signedIn={params.signedIn === '1'}
    />
  )
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ signedIn?: string }>
}) {
  return (
    <Suspense fallback={<MembershipPageSkeleton />}>
      <MembershipContent searchParams={searchParams} />
    </Suspense>
  )
}
