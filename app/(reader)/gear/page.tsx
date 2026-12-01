import type { Metadata } from 'next'
import { fieldGuides } from '@/app/(reader)/guides/field-guides'
import { gearSections } from '@/app/(reader)/guides/guide-content'
import { GuideShell } from '@/components/guides/GuideShell'

export const metadata: Metadata = {
  title: `${fieldGuides.gear.topic} | UNLV Mountain Club`,
  description: fieldGuides.gear.dek,
  alternates: { canonical: '/gear' },
}

export default function GearGuidePage() {
  return <GuideShell guide="gear" sections={gearSections} />
}
