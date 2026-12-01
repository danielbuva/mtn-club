import type { Metadata } from 'next'
import { fieldGuides } from '@/app/(reader)/guides/field-guides'
import { faqSections } from '@/app/(reader)/guides/guide-content'
import { GuideShell } from '@/components/guides/GuideShell'

export const metadata: Metadata = {
  title: `${fieldGuides.faq.topic} | UNLV Mountain Club`,
  description: fieldGuides.faq.dek,
  alternates: { canonical: '/faq' },
}

export default function FaqGuidePage() {
  return <GuideShell guide="faq" sections={faqSections} />
}
