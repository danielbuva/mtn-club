import type { Metadata } from 'next'
import { fieldGuides } from '@/app/(reader)/guides/field-guides'
import { costSections } from '@/app/(reader)/guides/guide-content'
import { GuideShell } from '@/components/guides/GuideShell'

export const metadata: Metadata = {
  title: `${fieldGuides.cost.topic} | UNLV Mountain Club`,
  description: fieldGuides.cost.dek,
  alternates: { canonical: '/cost' },
}

export default function CostGuidePage() {
  return <GuideShell guide="cost" sections={costSections} />
}
