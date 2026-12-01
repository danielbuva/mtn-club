import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { MembershipPage } from '@/components/membership/membership-page'
import { MembershipPageSkeleton } from '@/components/membership/membership-page-skeleton'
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
  const [viewer, params] = await Promise.all([getViewer(), searchParams])
  const account = viewer.userId
    ? await getMembershipAccount(viewer.userId)
    : null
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
