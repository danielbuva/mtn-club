import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import * as interests from '../lib/memberships/application-options.ts'

const source = readFileSync(
  new URL('../app/(landing)/membership-sign-up/actions.ts', import.meta.url),
  'utf8',
)
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText

test('membership signup logs the failed operation without provider payloads or applicant details', async () => {
  const email = 'synthetic@example.test'
  const details = {
    message: 'Synthetic failure',
    details: email,
    hint: 'Fixture private note',
    code: '23514',
  }
  const form = new FormData()
  for (const [name, value] of Object.entries({
    fullName: 'Synthetic Applicant',
    contactEmail: email,
    ageStatus: 'adult',
    duesStatus: 'paid',
    interests: interests.MEMBERSHIP_INTEREST_OPTIONS[0],
  }))
    form.set(name, value)

  for (const unavailable of [true, false]) {
    const events = []
    const dependencies = {
      '@/lib/memberships/application-options': interests,
      '@/lib/supabase/admin': {
        createAdminClient() {
          if (unavailable) throw new Error(details.hint)
          return { rpc: async () => ({ error: details }) }
        },
      },
      '@/lib/supabase/server': {
        createClient: async () => ({
          auth: {
            getUser: async () => ({ data: { user: { id: 'fixture', email } } }),
          },
        }),
      },
    }
    const actions = {}
    new Function('require', 'exports', 'console', compiled)(
      name => dependencies[name] ?? {},
      actions,
      { error: (...args) => events.push(args) },
    )
    const result = await actions.submitMembershipSignUp(
      { captchaResetKey: 0 },
      form,
    )
    assert.match(result.error, /temporarily unavailable|could not be saved/)
    assert.deepEqual(events, [
      [
        unavailable
          ? 'Membership sign-up server configuration unavailable.'
          : 'Membership sign-up persistence failed.',
      ],
    ])
  }
})
