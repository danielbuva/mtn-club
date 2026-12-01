import type { GuardianMessage } from './email'

function isLocalOrigin(value: string | undefined) {
  if (!value || !URL.canParse(value)) return false
  const url = new URL(value)
  return (
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  )
}

/** Synthetic guardian signing rehearsals use the integration stack's local inbox. */
export async function captureGuardianTestEmail(
  to: string,
  message: GuardianMessage,
  env: Readonly<Record<string, string | undefined>>,
  send: typeof fetch = fetch,
): Promise<boolean> {
  const port = env.GUARDIAN_TEST_MAILPIT_PORT
  if (
    env.NODE_ENV !== 'development' ||
    !isLocalOrigin(env.NEXT_PUBLIC_SITE_URL) ||
    !isLocalOrigin(env.NEXT_PUBLIC_SUPABASE_URL) ||
    !port ||
    !/^\d{1,5}$/.test(port) ||
    Number(port) < 1 ||
    Number(port) > 65535 ||
    !/^[^\s@]+@example\.test$/i.test(to)
  )
    return false

  try {
    const response = await send(`http://127.0.0.1:${port}/api/v1/send`, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        From: { Email: 'club@example.test' },
        To: [{ Email: to }],
        Subject: message.subject,
        Text: message.text,
        HTML: message.html,
      }),
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}
