// Seeds the disposable integration sandbox with a club-sized synthetic dataset
// for performance measurements. Never point this at a hosted project: the
// sandbox URL is asserted by auth-services.mjs before anything is written.
//
//   node scripts/perf/seed.mjs          # seed (idempotent: clears prior perf data)
//   node scripts/perf/seed.mjs --clean  # remove perf data only
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { admin, password } from '../../tests/integration/auth-services.mjs'

const PREFIX = 'perf-'
const sql = query =>
  execFileSync(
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
    { input: query, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  ).trim()
const lit = value =>
  value == null ? 'null' : `'${String(value).replaceAll("'", "''")}'`

function clean() {
  sql(`begin; set local session_replication_role=replica;
  create temp table perf_trips as select id from public.trips where schedule_key like '${PREFIX}%';
  ${[
    'trip_hosts',
    'trip_leaders',
    'trip_private',
    'registration_notifications',
    'registration_requests',
    'registration_offers',
    'registration_events',
    'registration_signatures',
    'registration_responses',
    'trip_attendance',
    'trip_rsvps',
    'trip_registration_settings',
    'registration_waivers',
    'trip_update_followers',
    'trip_favorites',
  ]
    .map(
      table =>
        `delete from public.${table} where trip_id in (select id from perf_trips);`,
    )
    .join('\n')}
  delete from public.gallery_photos where storage_path like '${PREFIX}%';
  delete from public.trips where id in (select id from perf_trips);
  delete from public.announcements where slug like '${PREFIX}%';
  delete from public.club_hosts where public_name like 'Perf %';
  delete from public.admin_user_roles where user_id in (select id from auth.users where email like '${PREFIX}%@example.test');
  delete from public.memberships where user_id in (select id from auth.users where email like '${PREFIX}%@example.test');
  delete from public.profiles where user_id in (select id from auth.users where email like '${PREFIX}%@example.test');
  delete from auth.identities where user_id in (select id from auth.users where email like '${PREFIX}%@example.test');
  set local session_replication_role=origin;
  delete from auth.users where email like '${PREFIX}%@example.test';
  commit;`)
}

async function account(label) {
  const email = `${PREFIX}${label}@example.test`
  const result = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (result.error || !result.data.user)
    throw new Error(`Could not create ${label}`)
  return { id: result.data.user.id, email }
}

const cleanOnly = process.argv.includes('--clean')
if (!cleanOnly) mkdirSync('test-results', { recursive: true })
clean()
if (cleanOnly) {
  console.log('Removed synthetic performance data.')
  process.exit(0)
}

const officer = await account('officer')
const member = await account('member')
const visitor = await account('visitor')

// Bulk members, inserted directly: they never sign in.
const MEMBERS = 320
const bulk = Array.from({ length: MEMBERS }, (_, i) => ({
  id: randomUUID(),
  email: `${PREFIX}bulk-${i}@example.test`,
  first: `Synthetic${i}`,
  last: `Member${i % 37}`,
}))
sql(`begin;
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
values ${bulk
  .map(
    u =>
      `('00000000-0000-0000-0000-000000000000','${u.id}','authenticated','authenticated',${lit(u.email)},'',now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','')`,
  )
  .join(',\n')};
insert into public.profiles(user_id,display_name,first_name,last_name) values
${[
  ...bulk.map(
    u =>
      `('${u.id}',${lit(`${u.first} ${u.last}`)},${lit(u.first)},${lit(u.last)})`,
  ),
  `('${officer.id}','Perf Officer','Perf','Officer')`,
  `('${member.id}','Perf Member','Perf','Member')`,
  `('${visitor.id}','Perf Visitor','Perf','Visitor')`,
].join(',\n')}
on conflict(user_id) do update set display_name=excluded.display_name,first_name=excluded.first_name,last_name=excluded.last_name;
insert into public.account_age_declarations(user_id,is_18_or_older)
select user_id,true from public.profiles where user_id in (${[...bulk.map(u => `'${u.id}'`), `'${member.id}'`, `'${visitor.id}'`].join(',')})
on conflict do nothing;
insert into public.memberships(user_id,status,joined_on,member_since)
select user_id,'active',current_date - 200,current_date - 200 from public.profiles
where user_id in (${[...bulk.slice(0, 240).map(u => `'${u.id}'`), `'${member.id}'`, `'${officer.id}'`].join(',')})
on conflict(user_id) do update set status='active';
insert into public.admin_user_roles(user_id,role_id) select '${officer.id}',id from public.admin_roles where is_super_admin;
commit;`)

// Hosts, trips, registrations.
const hosts = Array.from({ length: 6 }, (_, i) => ({
  id: randomUUID(),
  name: `Perf Host ${i + 1}`,
}))
sql(
  `insert into public.club_hosts(id,public_name,club_title,is_active,display_order) values ${hosts
    .map((h, i) => `('${h.id}',${lit(h.name)},'Trip Leader',true,${100 + i})`)
    .join(',')};`,
)

const activities = [
  ['hike'],
  ['climbing'],
  ['camping'],
  ['backpacking'],
  ['hike', 'camping'],
]
const places = [
  'Red Rock Canyon',
  'Mount Charleston',
  'Valley of Fire',
  'Zion National Park',
  'Joshua Tree',
  'Death Valley',
]
const trips = Array.from({ length: 180 }, (_, i) => {
  // 120 past trips over two years, 60 upcoming over the next six months.
  const dayOffset = i < 120 ? -((i + 1) * 6) : (i - 119) * 3
  return {
    id: randomUUID(),
    key: `${PREFIX}${i}`,
    title: `${places[i % places.length]} ${activities[i % activities.length].join(' & ')} #${i}`,
    dayOffset,
    official: i % 3 !== 0,
    capacity: 12 + (i % 4) * 4,
    tags: activities[i % activities.length],
    location: places[i % places.length],
  }
})
sql(`begin; set local "request.jwt.claim.sub"='${officer.id}';
insert into public.trips(id,schedule_key,title,starts_at,ends_at,capacity,waitlist_enabled,is_official,activity_tags,location_public,description_public,overview_what,overview_where,difficulty,created_by,lifecycle_status,visibility)
values ${trips
  .map(
    t =>
      `('${t.id}',${lit(t.key)},${lit(t.title)},date_trunc('day',now()) + interval '${t.dayOffset} days' + interval '15 hours',date_trunc('day',now()) + interval '${t.dayOffset} days' + interval '22 hours',${t.capacity},true,${t.official},array[${t.tags.map(lit).join(',')}],${lit(t.location)},${lit(`Synthetic description for ${t.title}. `.repeat(6))},'A day outside with the club.','Meet at the trailhead.','beginner','${officer.id}','published','public')`,
  )
  .join(',\n')};
insert into public.trip_private(trip_id,meetup_point,required_gear,recommended_gear)
select id,'Student Union north lot',array['Water','Sun protection'],array['Poles'] from public.trips where schedule_key like '${PREFIX}%'
on conflict(trip_id) do nothing;
insert into public.trip_hosts(trip_id,host_id,credited_title,sort_order)
values ${trips.map((t, i) => `('${t.id}','${hosts[i % hosts.length].id}','Trip Leader',0)`).join(',')};
commit;`)

const rsvpRows = []
trips.forEach((trip, tripIndex) => {
  const confirmed = Math.min(trip.capacity, 4 + ((tripIndex * 7) % 20))
  for (let k = 0; k < confirmed; k++) {
    rsvpRows.push(
      `('${trip.id}','${bulk[(tripIndex * 11 + k) % MEMBERS].id}','going','confirmed',now() - interval '${k} minutes')`,
    )
  }
  if (confirmed === trip.capacity) {
    for (let k = 0; k < 5; k++) {
      rsvpRows.push(
        `('${trip.id}','${bulk[(tripIndex * 11 + confirmed + k) % MEMBERS].id}','waitlisted','waitlisted',now() - interval '${k} minutes')`,
      )
    }
  }
})
// The member persona holds a few upcoming registrations for /profile/trips.
for (const trip of trips.filter(t => t.dayOffset > 0).slice(1, 4))
  rsvpRows.push(`('${trip.id}','${member.id}','going','confirmed',now())`)
sql(`begin; set local session_replication_role=replica;
insert into public.trip_rsvps(trip_id,user_id,status,registration_state,registered_at) values
${rsvpRows.join(',\n')} on conflict do nothing; commit;`)

// Announcements and gallery.
sql(`insert into public.announcements(slug,title,subtitle,description,content,status,starts_at,ends_at,author_name) values
${Array.from(
  { length: 24 },
  (_, i) =>
    `(${lit(`${PREFIX}notice-${i}`)},${lit(`Synthetic notice ${i}`)},'Club update',${lit('A synthetic announcement for measurement.')},${lit('Paragraph of synthetic content. '.repeat(40))},'published',now() - interval '${i * 9 + (i === 0 ? 0 : 1)} days',now() + interval '${i === 0 ? 20 : -(i * 9 - 5)} days','Perf Officer')`,
).join(',\n')};
insert into public.gallery_photos(storage_path,title,alt_text,caption,taken_on,sort_order,is_published,uploaded_by) values
${Array.from(
  { length: 60 },
  (_, i) =>
    `(${lit(`${PREFIX}photo-${i}.jpg`)},${lit(`Synthetic photo ${i}`)},${lit(`Synthetic hikers on trail ${i}`)},null,current_date - ${i * 5},${i},true,'${officer.id}')`,
).join(',\n')};`)

const summary = sql(
  `select count(*) filter (where starts_at > now()) || ' upcoming, ' || count(*) filter (where starts_at <= now()) || ' past' from public.trips where schedule_key like '${PREFIX}%'`,
)
const upcoming = trips.find(t => t.dayOffset > 0)
writeFileSync(
  'test-results/perf-fixture.json',
  JSON.stringify(
    {
      officer: officer.email,
      member: member.email,
      visitor: visitor.email,
      upcomingTripId: upcoming.id,
      pastTripId: trips[0].id,
    },
    null,
    2,
  ),
)
console.log(
  `Seeded ${MEMBERS + 3} accounts, ${trips.length} trips (${summary}), ${rsvpRows.length} registrations, 24 announcements, 60 photos.`,
)
