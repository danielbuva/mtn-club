/**
 * Cache tags for data anyone may read. Entries under these tags are fetched
 * with the anonymous Supabase client, so they never contain per-user data and
 * can be shared by every visitor.
 *
 * Writes must expire the matching tag: `updateTag` in server actions (the
 * editor sees the change on the next render), `revalidateTag(tag, 'max')`
 * elsewhere (stale-while-revalidate). Time-dependent content also carries a
 * short `cacheLife`, so trips moving into the past and announcement windows
 * opening or closing appear within minutes without a write.
 */
export const PUBLIC_TAGS = {
  /** Trips, schedules, and trip host credits shown to everyone. */
  trips: 'public:trips',
  /** The leadership roster (`club_hosts`). Also feeds schedule credits. */
  hosts: 'public:hosts',
  announcements: 'public:announcements',
  gallery: 'public:gallery',
} as const

export type PublicTag = (typeof PUBLIC_TAGS)[keyof typeof PUBLIC_TAGS]
