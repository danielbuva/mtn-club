import 'server-only'
import { randomUUID } from 'node:crypto'
import { deliverRegistrationEmail } from '@/lib/registration/delivery'
import type { GuardianMessage } from './email'
import { captureGuardianTestEmail } from './test-mail'

export function siteOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : null
}

export async function sendGuardianEmail(
  to: string,
  message: GuardianMessage,
): Promise<{ sent: boolean }> {
  const apiKey = process.env.REGISTRATION_RESEND_API_KEY
  const from = process.env.REGISTRATION_EMAIL_FROM
  if (process.env.GUARDIAN_TEST_MAILPIT_PORT) {
    return { sent: await captureGuardianTestEmail(to, message, process.env) }
  }
  if (!apiKey || !from) return { sent: false }
  const result = await deliverRegistrationEmail({
    jobId: `guardian/${randomUUID()}`,
    apiKey,
    from,
    to,
    message,
  })
  return { sent: result.errorCode === null }
}
