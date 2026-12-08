// Builds or serves a production build wired to the disposable sandbox through
// the latency proxy (scripts/perf/latency-proxy.mjs).
//
//   node scripts/perf/start-app.mjs build
//   node scripts/perf/start-app.mjs start [port=3150]
import { spawn } from 'node:child_process'
import { disabledExternalProviders } from '../../tests/browser/disabled-external-providers.mjs'
import { status } from '../../tests/integration/auth-services.mjs'

const [mode = 'start', port = '3150'] = process.argv.slice(2)
const proxy = process.env.PERF_SUPABASE_URL ?? 'http://127.0.0.1:55699'
const args =
  mode === 'build'
    ? ['build']
    : ['start', '--hostname', '127.0.0.1', '--port', port]
const app = spawn('pnpm', args, {
  stdio: 'inherit',
  env: {
    ...process.env,
    ...disabledExternalProviders,
    AUTH_BROWSER_TEST: 'false',
    REGISTRATION_BROWSER_TEST: 'false',
    AUTH_RELEASE_ENV: 'test',
    VERCEL_ENV: 'preview',
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${port}`,
    NEXT_PUBLIC_SUPABASE_URL: proxy,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.ANON_KEY,
    SUPABASE_SECRET_KEY: status.SERVICE_ROLE_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  },
})
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => app.kill(signal))
app.on('exit', code => process.exit(code ?? 1))
