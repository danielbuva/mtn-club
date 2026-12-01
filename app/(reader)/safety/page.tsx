import type { Metadata } from 'next'
import { fieldGuides } from '@/app/(reader)/guides/field-guides'
import { safetySections } from '@/app/(reader)/guides/guide-content'
import { GuideShell } from '@/components/guides/GuideShell'

export const metadata: Metadata = {
  title: `${fieldGuides.safety.topic} | UNLV Mountain Club`,
  description: fieldGuides.safety.dek,
  alternates: { canonical: '/safety' },
}

export default function SafetyGuidePage() {
  return <GuideShell guide="safety" sections={safetySections} />
}
