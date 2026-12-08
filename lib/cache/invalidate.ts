import 'server-only'

import { updateTag } from 'next/cache'
import type { PublicTag } from '@/lib/cache/public-tags'

/**
 * Expire public cache entries after a write in a server action, so the person
 * who made the change sees it immediately. Only call from server actions.
 */
export function expirePublicData(...tags: PublicTag[]): void {
  for (const tag of new Set(tags)) updateTag(tag)
}
