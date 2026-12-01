import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import {
  admin,
  captchaToken,
  cleanup,
  client,
  createAccount,
  password,
  successful,
} from './auth-services.mjs'

const tripIds = []
const applicantIds = []

after(async () => {
  try {
    if (tripIds.length)
      successful(await admin.from('trips').delete().in('id', tripIds))
    if (applicantIds.length) {
      for (const table of [
        'membership_applications',
        'membership_entitlements',
        'membership_zelle_payments',
      ])
        successful(await admin.from(table).delete().in('user_id', applicantIds))
    }
  } finally {
    await cleanup()
  }
})

async function createApplicant(ageStatus) {
  const user = await createAccount()
  applicantIds.push(user.id)
  successful(
    await admin.rpc('submit_membership_signup', {
      p_user_id: user.id,
      p_full_name: 'Synthetic Applicant',
      p_contact_email: user.email,
      p_age_status: ageStatus,
      p_dues_payment_claimed: true,
      p_primary_interest: 'Hiking',
      p_experience_notes: null,
      p_mailing_list_opt_in: false,
    }),
  )
  return user
}

async function createApplicantClient(email) {
  const applicant = client()
  successful(
    await applicant.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    }),
  )
  return applicant
}

async function readAccess(applicant) {
  return successful(await applicant.rpc('get_my_membership_access').single())
}

test('membership access progresses from provisional reads to member writes after dues and guardian review', async () => {
  const adult = await createApplicant('adult')
  const minor = await createApplicant('minor')
  const reviewer = await createAccount()
  const role = successful(
    await admin
      .from('admin_roles')
      .select('id')
      .eq('key', 'president')
      .single(),
  )
  successful(
    await admin
      .from('admin_user_roles')
      .insert({ user_id: reviewer.id, role_id: role.id }),
  )
  const startsAt = new Date(Date.now() + 48 * 3600000).toISOString()
  const endsAt = new Date(Date.now() + 50 * 3600000).toISOString()
  const privateTrip = await admin
    .from('trips')
    .insert({
      title: 'Synthetic members-only trip',
      visibility: 'members',
      starts_at: startsAt,
      ends_at: endsAt,
      description_public: 'Synthetic membership access test.',
      activity_tags: ['test'],
      is_official: false,
    })
    .select('id')
    .single()
  successful(privateTrip)
  tripIds.push(privateTrip.data.id)

  const adultClient = await createApplicantClient(adult.email)
  const adultBefore = await readAccess(adultClient)
  assert.equal(adultBefore.access_active, false)
  assert.equal(adultBefore.provisional_access, true)

  const provisionalRead = await adultClient
    .from('trips')
    .select('id')
    .eq('id', privateTrip.data.id)
    .maybeSingle()
  successful(provisionalRead)
  assert.equal(provisionalRead.data?.id, privateTrip.data.id)

  const blockedCreate = await adultClient.from('trips').insert({
    title: 'Synthetic provisional trip',
    visibility: 'public',
    starts_at: startsAt,
    ends_at: endsAt,
    created_by: adult.id,
    activity_tags: ['test'],
    is_official: false,
  })
  assert.ok(blockedCreate.error)

  const adultConfirmation = await admin.rpc(
    'confirm_zelle_membership_application',
    { p_user_id: adult.id, p_reviewer_id: reviewer.id },
  )
  successful(adultConfirmation)

  const adultAfter = await readAccess(adultClient)
  assert.equal(adultAfter.access_active, true)
  assert.equal(adultAfter.provisional_access, false)

  const fullCreate = await adultClient
    .from('trips')
    .insert({
      title: 'Synthetic confirmed trip',
      visibility: 'public',
      starts_at: startsAt,
      ends_at: endsAt,
      created_by: adult.id,
      activity_tags: ['test'],
      is_official: false,
    })
    .select('id')
    .single()
  successful(fullCreate)
  tripIds.push(fullCreate.data.id)

  const minorClient = await createApplicantClient(minor.email)
  const minorBefore = await readAccess(minorClient)
  assert.equal(minorBefore.access_active, false)
  assert.equal(minorBefore.provisional_access, false)

  const prematureMinorConfirmation = await admin.rpc(
    'confirm_zelle_membership_application',
    { p_user_id: minor.id, p_reviewer_id: reviewer.id },
  )
  assert.match(
    prematureMinorConfirmation.error?.message ?? '',
    /guardian consent/,
  )

  const guardianConfirmation = await admin.rpc(
    'confirm_membership_guardian_consent',
    { p_user_id: minor.id, p_reviewer_id: reviewer.id },
  )
  successful(guardianConfirmation)

  const minorProvisional = await readAccess(minorClient)
  assert.equal(minorProvisional.provisional_access, true)

  const minorConfirmation = await admin.rpc(
    'confirm_zelle_membership_application',
    { p_user_id: minor.id, p_reviewer_id: reviewer.id },
  )
  successful(minorConfirmation)

  const minorAfter = await readAccess(minorClient)
  assert.equal(minorAfter.access_active, true)
  assert.equal(minorAfter.provisional_access, false)
})
