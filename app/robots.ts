import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === 'preview') {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: {
      userAgent: '*',
      disallow: ['/api/', '/admin', '/profile', '/guardian/', '/auth/'],
    },
    sitemap: 'https://unlvmountainclub.com/sitemap.xml',
  }
}
