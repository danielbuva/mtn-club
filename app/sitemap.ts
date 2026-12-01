import type { MetadataRoute } from 'next'

// Only these permanent public entry points belong in search. Trip visibility
// and guardian links can change independently of a deployment.
const publicPages = [
  '/',
  '/welcome',
  '/join',
  '/schedule',
  '/calendar',
  '/trips',
  '/membership',
  '/learn-more',
  '/gear',
  '/safety',
  '/cost',
  '/faq',
  '/about',
  '/team',
  '/announcements',
  '/gallery',
  '/privacy',
  '/terms',
]

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map(path => ({
    url: new URL(path, 'https://unlvmountainclub.com').href,
  }))
}
