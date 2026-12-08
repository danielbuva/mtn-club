import { Suspense } from 'react'
import { ViewerProvider } from '@/components/auth/viewer-provider'
import { MemberCTA, type MemberCTAProps } from '@/components/member-cta'
import { getViewer } from '@/lib/auth/viewer'

async function ViewerAwareMemberCTA(props: MemberCTAProps) {
  const viewer = await getViewer()
  return (
    <ViewerProvider viewer={viewer}>
      <MemberCTA {...props} />
    </ViewerProvider>
  )
}

/**
 * The membership call to action for a page that is otherwise static. Only this
 * link waits for the viewer, so the rest of the page renders immediately. The
 * fallback reserves the link's space without showing it, because members
 * should never see it.
 */
export function ViewerMemberCTA(props: MemberCTAProps) {
  return (
    <Suspense
      fallback={
        <span aria-hidden="true" className={`invisible ${props.className}`}>
          {props.children ?? 'Annual Membership'}
          {props.icon}
        </span>
      }
    >
      <ViewerAwareMemberCTA {...props} />
    </Suspense>
  )
}
