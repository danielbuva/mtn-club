import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { galleryImageUrl } from '@/lib/gallery/images'
import { createPublicClient } from '@/lib/supabase/public'
import type { Database } from '@/lib/supabase/types'

export type GalleryPhotoRow =
  Database['public']['Tables']['gallery_photos']['Row']

export type PublicGalleryPhoto = Pick<
  GalleryPhotoRow,
  'id' | 'title' | 'alt_text' | 'caption' | 'taken_on' | 'trip_id'
> & {
  imageUrl: string
  unoptimized?: boolean
}

const publicGallerySelect =
  'id, title, alt_text, caption, taken_on, trip_id, storage_path'

export type PublishedGalleryResult =
  | { status: 'ok'; photos: PublicGalleryPhoto[] }
  | { status: 'error' }

/** Published photos, shared by every visitor until the gallery editor writes. */
export async function fetchPublishedGalleryPhotos(): Promise<PublishedGalleryResult> {
  'use cache'
  cacheTag(PUBLIC_TAGS.gallery)
  const result = await loadPublishedGalleryPhotos()
  // The editor expires this tag immediately. Bound staleness for changes made
  // outside the editor, such as a direct correction in Supabase.
  if (result.status === 'ok')
    cacheLife({ stale: 0, revalidate: 60, expire: 120 })
  else cacheLife('seconds')
  return result
}

async function loadPublishedGalleryPhotos(): Promise<PublishedGalleryResult> {
  try {
    const supabase = createPublicClient()
    const { data, error } = await supabase
      .from('gallery_photos')
      .select(publicGallerySelect)
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('taken_on', { ascending: false, nullsFirst: false })

    if (error) return { status: 'error' }

    return {
      status: 'ok',
      photos: (data ?? []).map(photo => ({
        id: photo.id,
        title: photo.title,
        alt_text: photo.alt_text,
        caption: photo.caption,
        taken_on: photo.taken_on,
        trip_id: photo.trip_id,
        imageUrl: galleryImageUrl(photo),
        unoptimized: true,
      })),
    }
  } catch {
    return { status: 'error' }
  }
}
