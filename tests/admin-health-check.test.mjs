import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { promisify } from 'node:util'

const execute = promisify(execFile)

async function runCheck(responseFor) {
  const requests = []
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const role = request.headers.apikey
    requests.push({ method: request.method, url, role })

    let result
    if (responseFor) result = responseFor(url, role)
    if (!result) {
      if (url.pathname === '/rest/v1/rpc/handoff_schema_ready')
        result = { body: true }
      else if (role === 'anonymous-fixture') result = { count: 0 }
      else if (url.pathname.endsWith('/admin_user_roles')) result = { count: 3 }
      else if (url.pathname.endsWith('/club_terms')) result = { count: 1 }
      else result = { count: 0 }
    }
    response.writeHead(result.status ?? 200, {
      'content-type': 'application/json',
      ...(result.count !== undefined && {
        'content-range': `*/${result.count}`,
      }),
    })
    response.end(JSON.stringify(result.body ?? []))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const { stdout, stderr } = await execute(
      process.execPath,
      ['scripts/check-admin-readiness.mjs'],
      {
        cwd: new URL('../', import.meta.url),
        env: {
          NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'anonymous-fixture',
          SUPABASE_SECRET_KEY: 'server-fixture',
        },
      },
    )
    return { stdout, stderr, requests }
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
}

test('admin health check requests no row bodies and accepts role and term turnover', async () => {
  const { stdout, stderr, requests } = await runCheck((url, role) => {
    if (
      role === 'anonymous-fixture' &&
      url.pathname.endsWith('/admin_user_roles')
    )
      return { status: 401, body: { code: '42501' } }
    if (role === 'server-fixture' && url.searchParams.has('status'))
      return { count: 2 }
  })
  assert.equal(stdout.trim(), 'Read-only admin checks passed.')
  assert.match(stderr, /Review open account deletion jobs/)
  assert.ok(
    requests.some(
      ({ url }) =>
        url.searchParams.get('admin_roles.is_super_admin') === 'eq.true',
    ),
  )
  assert.ok(
    requests.some(({ url }) => url.searchParams.get('is_active') === 'eq.true'),
  )
  assert.ok(requests.some(({ role }) => role === 'anonymous-fixture'))
  for (const { method, url } of requests) {
    assert.ok(url.pathname.startsWith('/rest/v1/'))
    assert.ok(
      method === 'HEAD' ||
        (method === 'GET' &&
          (url.searchParams.get('limit') === '0' ||
            url.pathname === '/rest/v1/rpc/handoff_schema_ready')),
    )
  }
})

test('admin health check fails closed on visible private rows or missing counts', async () => {
  for (const response of [{ count: 1 }, {}]) {
    await assert.rejects(
      runCheck((_url, role) =>
        role === 'anonymous-fixture' ? response : null,
      ),
      /Anonymous visibility check failed/,
    )
  }
})

test('a rejected anonymous key and a missing readiness migration both fail the check', async () => {
  await assert.rejects(
    runCheck((_url, role) =>
      role === 'anonymous-fixture'
        ? { status: 401, body: { message: 'bad test key' } }
        : null,
    ),
    /Anonymous visibility check failed/,
  )
  await assert.rejects(
    runCheck(url => (url.pathname.includes('/rpc/') ? { status: 404 } : null)),
    /schema readiness check/,
  )
})

test('admin health check reports missing officer redundancy and missing terms', async () => {
  await assert.rejects(
    runCheck(url =>
      url.searchParams.has('admin_roles.is_super_admin') ? { count: 1 } : null,
    ),
    /Check super-admin assignments/,
  )
  await assert.rejects(
    runCheck(url => (url.searchParams.has('is_active') ? { count: 0 } : null)),
    /one active club term/,
  )
})
