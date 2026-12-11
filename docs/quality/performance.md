# Public page performance

After loading the home cover on demand, the homepage downloads one cover image on arrival. Lighthouse 13.6.0 and Chrome for Testing 159 measured both production revisions with fresh browser profiles. Each result is a median of three runs.

| Home visit | Baseline `2a53129` | After `74ba365` |
| --- | ---: | ---: |
| Mobile LCP | 6.17 s | 3.02 s |
| Mobile image transfer | 805 KiB | 172 KiB |
| Desktop LCP | 1.81 s | 1.15 s |
| Desktop image transfer | 2,784 KiB | 837 KiB |

These are lab samples. Public CrUX data was unavailable for the origin during the baseline. The script also measures join and sign-in on both profiles. Run it with Chrome installed, or set `CHROME_PATH` to the executable.

```sh
npm exec --yes --package=lighthouse@13.6.0 -- node scripts/measure-public-pages.mjs https://unlvmountainclub.com
```

The [carousel browser test](../../tests/browser/cover-rotation.spec.ts) checks keyboard navigation and that the current cover stays visible until the next image loads.

# Signed-in and server performance

The `perf/instant-experience` branch measured every public, member, and officer journey against `main` in the disposable integration sandbox. Supabase requests passed through a proxy adding 15 ms each, roughly the distance to a hosted region. Each figure is a median of seven or nine warm requests.

| Journey | `main` | Branch | Supabase calls per view |
| --- | ---: | ---: | ---: |
| Anonymous schedule | 84 ms | 18 ms | 3 → 0 |
| Anonymous calendar | 59 ms | 14 ms | 3 → 0 |
| Anonymous gallery and team | 25–30 ms | 8–12 ms | 1 → 0 |
| Anonymous noticeboard | 24 ms | 27 ms | 2 → 1 |
| Member calendar | 125 ms | 84 ms | 13 → 5 |
| Member trip registration | 124 ms | 104 ms | 11 → 7 |
| Member My Trips | 112 ms | 90 ms | 10 → 6 |
| Officer trip page | 153 ms | 107 ms | 30 → 20 |
| Officer registration desk | 109 ms | 72 ms | 12 → 10 |

Every signed-in page now verifies the user once per request, down from two checks on protected pages. On a mobile load, `/about` dropped from 4.1 MB to 1.5 MB and `/gallery` from 6.4 MB to 1.1 MB.

## What changed

- **Shared public content.** The schedule, calendar, announcement archive, gallery, roster, and home trips are read with the anonymous client and cached under `public:*` tags. Officer edits expire the affected tag. The active announcement uses one uncached RPC on the home and noticeboard pages so scheduled notices start and end on time.
- **One auth check per request.** `getRequestUser` and `getViewer` are request-scoped, and the proxy reads the signed session claims instead of making a second network check. Pages still verify the user with Supabase Auth, so revoked sessions stop working immediately.
- **Fewer waterfalls.** The trip page, membership page, and profile load their independent queries in parallel. Registration commands refresh the page only after a failure, because the server action already returns the updated page.
- **Private photos.** Publishing and unpublishing expire the gallery list in the same server action. The image route checks publication and storage before returning an empty 304 for an unchanged object. Unpublished images return 404 to public visitors.
- **Images.** The optimizer serves AVIF where supported and resizes the Involvement Center photos.

## Opening a trip

Trip links share one prefetched page shell, and the loading skeleton shows the title the reader tapped. Medians of seven runs on a throttled phone:

| Navigation | Title before | Title after | Full page before | Full page after |
| --- | ---: | ---: | ---: | ---: |
| Member, trips list to trip | 427 ms | 102 ms | 440 ms | 153 ms |
| Anonymous, trips list to trip | 155 ms | 101 ms | 171 ms | 156 ms |

The trips list now prefetches the trip page's shell and scripts in the background after it loads.

Page loads no longer send a background request to check for a sign-in message. They ask only when sign-in left one.

## Budgets and checks

`tests/cache-isolation.test.mjs` runs with `pnpm test`. It fails if any `'use cache'` body reads cookies, headers, the signed-in client, or the viewer.

To check the per-view budgets in `scripts/perf/budgets.mjs` against the sandbox:

```sh
pnpm setup:integration
pnpm perf:seed
node scripts/perf/latency-proxy.mjs 55699 15
node scripts/perf/start-app.mjs build 3150 && node scripts/perf/start-app.mjs start 3150
pnpm perf:measure
pnpm perf:budgets
```

Start the proxy and the app in separate terminals. Set `NEXT_PUBLIC_DISCORD_INVITE_URL` and `NEXT_PUBLIC_INSTAGRAM_URL` for the production build and server. Budgets on SQL statements, Supabase calls, and auth checks are exact. Budgets on time and HTML size only catch large regressions. `measure-client.mjs`, `trace-navigation.mjs`, and `largest-responses.mjs` diagnose browser-side timing and page weight.

## Measured and not adopted

- **Partial Prefetching for the whole site.** It added 4–19 KB of gzipped HTML to each page load measured. Only the trip page opts in.
- **Starting a member's calendar before the membership check.** It saved about 25 ms for full members but made extra database calls for signed-in visitors without a membership.
- **Registration summaries.** `get_registration_summaries` costs about 19 ms for 60 upcoming trips and checks requirements trip by trip. Rewrite it as a set-based query only with realistic waiver and signature data, because it decides who may register.
