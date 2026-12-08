import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { createPublicClient } from '@/lib/supabase/public'

// Published announcements are public. They are cached for every visitor and
// expired by the announcement editor. `minutes` lets scheduled start and end
// times take effect within about a minute without a write.

export async function getActiveAnnouncement() {
  'use cache'
  cacheTag(PUBLIC_TAGS.announcements)
  const { data, error } = await createPublicClient().rpc(
    'get_active_announcement',
  )
  if (error) {
    console.error('Unable to load homepage announcement:', error.code)
    // Retry soon instead of hiding the announcement for minutes.
    cacheLife('seconds')
    return null
  }
  cacheLife('minutes')
  return data?.[0] ?? null
}

async function loadPublishedAnnouncements() {
  'use cache'
  cacheTag(PUBLIC_TAGS.announcements)
  const { data, error } = await createPublicClient()
    .from('announcements')
    .select('*')
    .eq('status', 'published')
    .order('starts_at', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
  if (error) {
    cacheLife('seconds')
    return null
  }
  cacheLife('minutes')
  return data
}

export async function getPublishedAnnouncements() {
  const data = await loadPublishedAnnouncements()
  if (!data)
    throw new Error('Announcements could not be loaded. Please try again.')
  return data
}

async function loadAnnouncementBySlug(slug: string) {
  'use cache'
  cacheTag(PUBLIC_TAGS.announcements)
  const { data, error } = await createPublicClient()
    .from('announcements')
    .select('*')
    .eq('status', 'published')
    .eq('slug', slug)
    .maybeSingle()
  if (error) {
    cacheLife('seconds')
    return { ok: false as const }
  }
  cacheLife('minutes')
  return { ok: true as const, data }
}

export async function getAnnouncementBySlug(slug: string) {
  const result = await loadAnnouncementBySlug(slug)
  if (!result.ok)
    throw new Error('This announcement could not be loaded. Please try again.')
  return result.data
}
