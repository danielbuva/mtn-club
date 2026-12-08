import { Footer } from '@/components/footer'
import { PublicThumbNavigation } from '@/components/navigation/public-thumb-navigation'

// No viewer lookup here: pages that personalize (profile, the membership call
// to action) wait for the viewer inside their own Suspense boundaries, so the
// shared chrome and static pages are not held back by an Auth round trip.
export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div data-editorial-surface className="min-h-screen flex flex-col">
      <PublicThumbNavigation />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  )
}
