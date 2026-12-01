import type { Metadata, Viewport } from 'next'
import { startHereSections } from '@/app/(reader)/guides/guide-content'
import { GuideShell } from '@/components/guides/GuideShell'

export const metadata: Metadata = {
  alternates: { canonical: '/learn-more' },
  title: 'Learn More | UNLV Mountain Club',
  description:
    'Learn what UNLV Mountain Club does, how trips work, and how to get involved.',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F1DF' },
    { media: '(prefers-color-scheme: dark)', color: '#28211D' },
  ],
}

export default function LearnMorePage() {
  return <GuideShell guide="learn-more" sections={startHereSections} />
}
