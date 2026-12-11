// Performance budgets for the sandbox journeys measured by measure-server.mjs.
//
// Counts per view (SQL statements, Supabase API calls, auth checks) are
// deterministic, so they are tight: a new query or a second auth check on a
// page fails the check. Times and bytes vary with the machine, so they only
// catch large regressions. Raise a budget in the same commit that justifies
// the extra work.
//
// Public pages that every visitor shares are served from the tagged cache:
// they must not reach Supabase at all on a warm request.

const sharedPublic = { sql: 0, api: 0, auth: 0, totalMs: 60 }

export const budgets = {
  anonymous: {
    '/': { ...sharedPublic, sql: 2, api: 1, kb: 140 },
    '/schedule': { ...sharedPublic, kb: 450 },
    '/calendar': { ...sharedPublic, kb: 320 },
    '/announcements': { ...sharedPublic, sql: 2, api: 1, kb: 120 },
    '/gallery': { ...sharedPublic, kb: 280 },
    '/team': { ...sharedPublic, kb: 140 },
    '/about': { ...sharedPublic, kb: 170 },
    '/membership': { ...sharedPublic, kb: 190 },
    '/join': { ...sharedPublic, kb: 130 },
    '/auth/login': { ...sharedPublic, kb: 220 },
    '/trips': { sql: 10, api: 4, auth: 0, totalMs: 150, kb: 280 },
    '/trips/:trip': { sql: 14, api: 6, auth: 0, totalMs: 120, kb: 130 },
  },
  // Signed-in pages verify the user once (auth 1) and share one viewer lookup.
  member: {
    '/': { sql: 15, api: 6, auth: 1, totalMs: 180, kb: 140 },
    '/trips': { sql: 23, api: 9, auth: 1, totalMs: 180, kb: 280 },
    '/trips/:trip': { sql: 37, api: 16, auth: 1, totalMs: 220, kb: 130 },
    '/trips/:trip/rsvp': { sql: 19, api: 7, auth: 1, totalMs: 220, kb: 80 },
    '/calendar': { sql: 15, api: 5, auth: 1, totalMs: 200, kb: 320 },
    '/membership': { sql: 33, api: 14, auth: 1, totalMs: 200, kb: 190 },
    '/profile': { sql: 15, api: 5, auth: 1, totalMs: 180, kb: 140 },
    '/profile/trips': { sql: 17, api: 6, auth: 1, totalMs: 180, kb: 140 },
    '/profile/settings': { sql: 15, api: 5, auth: 1, totalMs: 180, kb: 160 },
    '/about': { sql: 15, api: 5, auth: 1, totalMs: 180, kb: 170 },
  },
  officer: {
    '/admin': { sql: 27, api: 11, auth: 1, totalMs: 250, kb: 230 },
    '/admin/trips': { sql: 29, api: 12, auth: 1, totalMs: 250, kb: 1000 },
    '/admin/membership': { sql: 23, api: 9, auth: 1, totalMs: 250, kb: 480 },
    '/admin/accounts': { sql: 25, api: 10, auth: 1, totalMs: 250, kb: 300 },
    '/admin/registration': { sql: 25, api: 10, auth: 1, totalMs: 200, kb: 180 },
    '/admin/trips/:trip/registrations': {
      sql: 23,
      api: 9,
      auth: 1,
      totalMs: 200,
      kb: 210,
    },
    '/trips/:trip': { sql: 45, api: 20, auth: 1, totalMs: 250, kb: 155 },
    '/schedule': { sql: 21, api: 8, auth: 1, totalMs: 220, kb: 450 },
  },
}

const limits = [
  ['sqlPerView', 'sql', 'SQL statements per view'],
  ['apiPerView', 'api', 'Supabase API calls per view'],
  ['authPerView', 'auth', 'auth checks per view'],
  ['totalMs', 'totalMs', 'ms to the last byte'],
  ['kb', 'kb', 'KB of HTML'],
]

// Returns one message per broken budget, and per journey missing from either side.
export function budgetViolations(results) {
  const violations = []
  const seen = new Set()
  for (const row of results) {
    const key = `${row.persona} ${row.path}`
    seen.add(key)
    const budget = budgets[row.persona]?.[row.path]
    if (!budget) {
      violations.push(`${key}: no budget; add one to scripts/perf/budgets.mjs`)
      continue
    }
    if (row.status >= 400)
      violations.push(`${key}: responded ${row.status}, not a page`)
    for (const [field, limit, label] of limits) {
      const value = row[field]
      if (value === null || value === undefined) {
        if (limit !== 'totalMs' && limit !== 'kb')
          violations.push(
            `${key}: ${label} not measured; is the proxy running?`,
          )
        continue
      }
      if (value > budget[limit])
        violations.push(`${key}: ${value} ${label}, budget ${budget[limit]}`)
    }
  }
  for (const [persona, paths] of Object.entries(budgets))
    for (const path of Object.keys(paths))
      if (!seen.has(`${persona} ${path}`))
        violations.push(`${persona} ${path}: budgeted but not measured`)
  return violations
}
