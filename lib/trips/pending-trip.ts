// The trip a reader just opened, so its loading skeleton can show the title
// they tapped instead of a placeholder. Kept in memory for one navigation.
type PendingTrip = { id: string; title: string; at: number }

const MAX_AGE_MS = 10_000
let pending: PendingTrip | null = null

export function rememberPendingTrip(id: string, title: string) {
  pending = { id, title, at: Date.now() }
}

export function pendingTripTitle(id: string): string | null {
  if (!pending || pending.id !== id) return null
  return Date.now() - pending.at <= MAX_AGE_MS ? pending.title : null
}
