import { execFileSync } from 'node:child_process'
import { type BrowserContext, expect } from '@playwright/test'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../integration/auth-services.mjs'

const origin = `http://127.0.0.1:${process.env.REGISTRATION_TEST_PORT ?? '3140'}`

export async function signIn(context: BrowserContext, user: { email: string }) {
  const client = createServerClient(status.API_URL, status.ANON_KEY, {
    cookies: {
      getAll: async () =>
        (await context.cookies()).map(cookie => ({
          name: cookie.name,
          value: cookie.value,
        })),
      setAll: async cookies => {
        await context.addCookies(
          cookies.map(cookie => ({
            name: cookie.name,
            value: cookie.value,
            url: origin,
            sameSite: 'Lax',
          })),
        )
      },
    },
  })
  const result = await client.auth.signInWithPassword({
    email: user.email,
    password,
    options: { captchaToken },
  })
  if (result.error) throw result.error
  // Auth and REST are separate local containers; wait until both accept the fresh token.
  await expect
    .poll(
      async () => {
        const response = await client
          .from('profiles')
          .select('user_id')
          .limit(1)
        return response.error === null
      },
      { timeout: 15000 },
    )
    .toBe(true)
}

export function sql(query: string) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_mtn-handoff-integration',
      'psql',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-X',
      '-qAt',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: query, encoding: 'utf8' },
  ).trim()
}
