import { spawn } from 'node:child_process'
import { disabledExternalProviders } from '../browser/disabled-external-providers.mjs'
import { status } from '../integration/auth-services.mjs'

const port = process.env.REGISTRATION_TEST_PORT ?? '3140'
const app = spawn(
  'pnpm',
  process.env.REGISTRATION_BUILD_ONLY === 'true'
    ? ['build']
    : [
        process.env.REGISTRATION_PRODUCTION_TEST === 'true' ? 'start' : 'dev',
        '--hostname',
        '127.0.0.1',
        '--port',
        port,
      ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      ...disabledExternalProviders,
      GUARDIAN_TEST_MAILPIT_PORT: '55624',
      AUTH_BROWSER_TEST: 'false',
      REGISTRATION_BROWSER_TEST: 'true',
      AUTH_RELEASE_ENV: 'test',
      VERCEL_ENV: 'preview',
      NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${port}`,
      NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.ANON_KEY,
      SUPABASE_SECRET_KEY: status.SERVICE_ROLE_KEY,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    },
  },
)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => app.kill(signal))
app.on('exit', code => process.exit(code ?? 1))
