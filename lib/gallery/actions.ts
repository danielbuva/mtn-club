'use server'

import { z } from 'zod'
import { getAdminContext } from '@/lib/admin/auth'
import { expirePublicData } from '@/lib/cache/invalidate'
import { PUBLIC_TAGS } from '@/lib/cache/public-tags'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const galleryEditSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('publication'), published: z.boolean() }),
  z.object({
    kind: z.literal('metadata'),
    title: z.string().trim().min(1),
    altText: z.string().trim().min(1),
    caption: z.string().trim().nullable(),
    tripId: z.uuid().nullable(),
    takenOn: z.iso.date().nullable(),
  }),
])

type GalleryActionResult = { ok: true } | { ok: false; message: string }

export async function updateGalleryPhoto(
  id: string,
  edit: z.input<typeof galleryEditSchema>,
): Promise<GalleryActionResult> {
  const parsed = galleryEditSchema.safeParse(edit)
  if (!z.uuid().safeParse(id).success || !parsed.success)
    return { ok: false, message: 'Check the photo details and try again.' }

  const context = await getAdminContext()
  if (!context?.permissions['gallery.update'])
    return {
      ok: false,
      message: 'You do not have access to edit gallery photos.',
    }

  const change = parsed.data
  const db = await createClient()
  const updated = await db
    .from('gallery_photos')
    .update(
      change.kind === 'publication'
        ? { is_published: change.published }
        : {
            title: change.title,
            alt_text: change.altText,
            caption: change.caption || null,
            trip_id: change.tripId,
            taken_on: change.takenOn,
          },
    )
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (updated.error || !updated.data)
    return {
      ok: false,
      message: 'Could not save the photo. Refresh and try again.',
    }

  expirePublicData(PUBLIC_TAGS.gallery)
  return { ok: true }
}

export async function discardGalleryUpload(path: string) {
  const context = await getAdminContext()
  if (
    !context?.permissions['gallery.create'] ||
    typeof path !== 'string' ||
    path.length > 80
  )
    return
  const [folder, file, ...rest] = path.split('/')
  const [stem, extension, ...suffix] = (file ?? '').split('.')
  if (
    folder !== context.userId ||
    rest.length ||
    suffix.length ||
    !z.uuid().safeParse(stem).success ||
    !z.enum(['jpg', 'png', 'webp', 'avif']).safeParse(extension).success
  )
    return

  const admin = createAdminClient()
  const reference = await admin
    .from('gallery_photos')
    .select('id')
    .eq('storage_path', path)
    .maybeSingle()
  if (!reference.error && !reference.data)
    await admin.storage.from('club_gallery').remove([path])
}

export async function removeGalleryPhoto(
  id: string,
): Promise<GalleryActionResult> {
  const context = await getAdminContext()
  const failure = 'Could not remove the photo. Refresh and try again.'
  if (
    !context?.permissions['gallery.delete'] ||
    !z.uuid().safeParse(id).success
  )
    return { ok: false, message: failure }

  const db = await createClient()
  const photo = await db
    .from('gallery_photos')
    .select('storage_path')
    .eq('id', id)
    .maybeSingle()
  if (photo.error || !photo.data) return { ok: false, message: failure }

  const path = photo.data.storage_path
  if (!path.startsWith('https://')) {
    const removed = await createAdminClient()
      .storage.from('club_gallery')
      .remove([path])
    if (removed.error) return { ok: false, message: failure }
  }
  const removed = await db.from('gallery_photos').delete().eq('id', id)
  if (removed.error) return { ok: false, message: failure }
  expirePublicData(PUBLIC_TAGS.gallery)
  return { ok: true }
}

/**
 * Reordering swaps two rows from the gallery editor. Refresh the public list
 * after either row changes, including when only one of the two writes succeeds.
 */
export async function expirePublicGallery(): Promise<void> {
  if (!(await getAdminContext())?.permissions['gallery.update']) return
  expirePublicData(PUBLIC_TAGS.gallery)
}
