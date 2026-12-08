// Guards the performance work against cross-user leaks: a 'use cache' body is
// shared by every visitor, so it must never read the request's cookies or a
// signed-in Supabase client. Public reads use the anonymous client instead.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const roots = ['app', 'components', 'lib']
const sourceFiles = root =>
  readdirSync(root).flatMap(name => {
    const path = join(root, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })

// The body of each cached function: from the directive to the closing brace
// at the indentation of the function that contains it.
function cachedBodies(source) {
  const bodies = []
  const lines = source.split('\n')
  lines.forEach((line, index) => {
    const directive = line.match(/^(\s*)['"]use cache(?::\s*\w+)?['"]/)
    if (!directive) return
    const closing = ' '.repeat(Math.max(0, directive[1].length - 2))
    const end = lines.findIndex(
      (candidate, at) =>
        at > index &&
        candidate.startsWith(`${closing}}`) &&
        !candidate.startsWith(`${closing} `),
    )
    bodies.push(lines.slice(index, end === -1 ? undefined : end).join('\n'))
  })
  return bodies
}

const requestScoped = [
  /\bcookies\(/,
  /\bheaders\(/,
  /\bdraftMode\(/,
  /\bconnection\(/,
  /\bgetRequestUser\(/,
  /\bgetViewer\(/,
  /\bauth\.getUser\(/,
  /\bauth\.getClaims\(/,
  // The cookie-bound client from @/lib/supabase/server.
  /(?<![\w.])createClient\(/,
  /\bcreateAdminClient\(/,
]

const cached = roots
  .flatMap(sourceFiles)
  .map(path => ({ path, bodies: cachedBodies(readFileSync(path, 'utf8')) }))
  .filter(file => file.bodies.length)

test('finds the cached public loaders', () => {
  assert.ok(cached.length >= 8, `found ${cached.length} cached files`)
})

for (const { path, bodies } of cached)
  test(`${path} caches only request-independent data`, () => {
    for (const body of bodies)
      for (const pattern of requestScoped)
        assert.doesNotMatch(
          body,
          pattern,
          `${path} cached body uses ${pattern}`,
        )
  })

test('the signed-in user is verified once per request', () => {
  const requestUser = readFileSync('lib/auth/request-user.ts', 'utf8')
  assert.match(requestUser, /export const getRequestUser = cache\(/)
  assert.doesNotMatch(requestUser, /['"]use cache/)
  const viewer = readFileSync('lib/auth/viewer.ts', 'utf8')
  assert.match(viewer, /export const getViewer = cache\(/)
  assert.doesNotMatch(viewer, /['"]use cache/)
})

test('private gallery photos are revalidated, never stored by shared caches', () => {
  const route = readFileSync('app/api/gallery/[photoId]/route.ts', 'utf8')
  assert.match(route, /private, no-cache/)
  assert.doesNotMatch(route, /\bpublic\b[^\n]*max-age|s-maxage|immutable/)
})
