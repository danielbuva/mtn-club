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
