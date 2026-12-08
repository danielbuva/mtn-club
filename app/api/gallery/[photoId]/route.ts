import { z } from 'zod'
import { galleryImageMimeTypes } from '@/lib/gallery/images'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Publication state is checked on every request, so unpublishing a photo takes
// effect immediately. Browsers may keep the bytes privately but must revalidate
// each time (`no-cache`). Revalidation checks both the row and storage metadata
// and skips downloading the image bytes when the stored version is unchanged.
const headers = {
  'Cache-Control': 'private, no-cache',
  'X-Content-Type-Options': 'nosniff',
}

const entityTag = (path: string, version: string) =>
  `"${Buffer.from(`${path}:${version}`).toString('base64url')}"`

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
    .select('storage_path')
    .eq('id', photoId)
    .maybeSingle()
  if (photo.error) return new Response(null, { status: 503, headers })
  const path = photo.data?.storage_path
  if (!path || path.startsWith('https://'))
    return new Response(null, { status: 404, headers })

  const bucket = createAdminClient().storage.from('club_gallery')
  const object = await bucket.info(path)
  if (object.error) return new Response(null, { status: 404, headers })
  if (
    object.data.contentType &&
    !galleryImageMimeTypes.has(object.data.contentType)
  )
    return new Response(null, { status: 404, headers })

  const version = object.data.version || object.data.etag
  const etag = version ? entityTag(path, version) : null
  if (etag && matches(request.headers.get('if-none-match'), etag))
    return new Response(null, {
      status: 304,
      headers: { ...headers, ETag: etag },
    })

  const image = await bucket.download(path)
  if (image.error || !galleryImageMimeTypes.has(image.data.type))
    return new Response(null, { status: 404, headers })

  return new Response(image.data.stream(), {
    headers: {
      ...headers,
      ...(etag ? { ETag: etag } : {}),
      'Content-Type': image.data.type,
      'Content-Length': String(image.data.size),
    },
  })
}
