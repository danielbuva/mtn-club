import { z } from 'zod'
import { galleryImageMimeTypes } from '@/lib/gallery/images'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Publication state is checked on every request, so unpublishing a photo takes
// effect immediately. Browsers may keep the bytes privately but must revalidate
// each time (`no-cache`); an unchanged photo costs one indexed lookup and an
// empty 304 instead of a storage download and the full image transfer.
const headers = {
  'Cache-Control': 'private, no-cache',
  'X-Content-Type-Options': 'nosniff',
}

/** Changes whenever the stored object or the row that points at it changes. */
const entityTag = (path: string, updatedAt: string | null) =>
  `"${Buffer.from(`${path}:${updatedAt ?? ''}`).toString('base64url')}"`

const matches = (header: string | null, tag: string) =>
  Boolean(
    header
      ?.split(',')
      .map(value => value.trim().replace(/^W\//, ''))
      .some(value => value === tag || value === '*'),
  )

export async function GET(
  request: Request,
  { params }: { params: Promise<{ photoId: string }> },
) {
  const { photoId } = await params
  if (!z.uuid().safeParse(photoId).success)
    return new Response(null, { status: 404, headers })

  const db = await createClient()
  const photo = await db
    .from('gallery_photos')
    .select('storage_path, updated_at')
    .eq('id', photoId)
    .maybeSingle()
  if (photo.error) return new Response(null, { status: 503, headers })
  const path = photo.data?.storage_path
  if (!path || path.startsWith('https://'))
    return new Response(null, { status: 404, headers })

  const etag = entityTag(path, photo.data?.updated_at ?? null)
  if (matches(request.headers.get('if-none-match'), etag))
    return new Response(null, {
      status: 304,
      headers: { ...headers, ETag: etag },
    })

  const image = await createAdminClient()
    .storage.from('club_gallery')
    .download(path)
  if (image.error || !galleryImageMimeTypes.has(image.data.type))
    return new Response(null, { status: 404, headers })

  return new Response(image.data.stream(), {
    headers: {
      ...headers,
      ETag: etag,
      'Content-Type': image.data.type,
      'Content-Length': String(image.data.size),
    },
  })
}
