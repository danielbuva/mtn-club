import { sql } from './browser/fixtures'

export function prepareGuardianWaiver(minorId: string, officerId: string) {
  sql(
    `begin;
     insert into public.profiles(user_id, display_name) values ('${minorId}', 'Fixture Participant')
       on conflict(user_id) do update set display_name = excluded.display_name;
     insert into public.account_age_declarations(user_id, is_18_or_older) values ('${minorId}', false);
     insert into public.admin_user_roles(user_id, role_id)
       select '${officerId}', id from public.admin_roles where is_super_admin;
     set local "request.jwt.claim.sub" = '${officerId}';
     set local "request.jwt.claim.role" = 'authenticated';
     select public.publish_annual_waiver(
       public.create_annual_waiver(jsonb_build_object(
         'event', 'Synthetic annual hiking waiver', 'sponsor', 'Fixture club',
         'effectiveFrom', make_date(extract(year from registration_private.waiver_today() - interval '6 months')::int, 7, 1),
         'activities', jsonb_build_array('hiking'), 'risks', 'Synthetic hiking disclosure for browser acceptance.'
       )), 'Synthetic browser fixture');
     commit;`,
  )
}

export function removeGuardianWaiver(minorId: string, officerId: string) {
  // Production retains append-only evidence. Remove only this test's local fixture rows.
  sql(
    `begin;
     set local session_replication_role = replica;
     create temp table fixture_requests on commit drop as
       select id from public.guardian_requests where participant_id = '${minorId}';
     create temp table fixture_waivers on commit drop as
       select waiver_id from public.registration_waiver_publications where published_by = '${officerId}';
     delete from registration_private.guardian_notifications where request_id in (select id from fixture_requests);
     delete from public.guardian_sessions where request_id in (select id from fixture_requests);
     delete from public.guardian_email_codes where request_id in (select id from fixture_requests);
     delete from public.guardian_request_tokens where request_id in (select id from fixture_requests);
     delete from public.guardian_requests where participant_id = '${minorId}';
     delete from public.guardian_contacts where participant_id = '${minorId}';
     delete from public.registration_signatures where user_id = '${minorId}';
     delete from public.registration_waiver_publications where published_by = '${officerId}';
     delete from public.registration_waivers where id in (select waiver_id from fixture_waivers);
     delete from public.admin_user_roles where user_id = '${officerId}';
     commit;`,
  )
}
