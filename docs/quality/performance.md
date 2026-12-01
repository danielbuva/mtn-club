# Public page performance

The home cover was the slowest of three anonymous entry points in a December 1, 2026 production sample. Before a visitor used the arrows, the carousel downloaded all six full-screen photographs. On the mobile preset the images accounted for 805 KiB of the 1,201 KiB visit.

## Production baseline

Each cell is the median of three fresh-browser navigations to the same URL between 09:51 and 09:55 UTC. Data comes from Lighthouse's performance score, Largest Contentful Paint (LCP), Cumulative Layout Shift (CLS), Total Blocking Time (TBT), and per-resource transfer sizes. JS includes scripts requested during navigation and prefetching. KiB = 1,024 bytes.

| Route | Profile | Performance / 100 | LCP | CLS | TBT | Total KiB | JS KiB | Image KiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | Mobile | 78 | 6.17 s | 0 | 34 ms | 1,201 | 279 | 805 |
| `/` | Desktop | 92 | 1.81 s | 0 | 0 ms | 3,180 | 279 | 2,784 |
| `/join` | Mobile | 100 | 0.95 s | 0.0003 | 73 ms | 432 | 295 | 0 |
| `/join` | Desktop | 100 | 0.28 s | 0 | 0 ms | 514 | 322 | 0 |
| `/auth/login` | Mobile | 100 | 1.08 s | 0 | 20 ms | 2,432 | 302 | 36 |
| `/auth/login` | Desktop | 100 | 0.64 s | 0.0103 | 0 ms | 2,546 | 302 | 121 |

Home LCP ranged from 3.02 to 6.17 s on mobile and 0.30 to 2.75 s on desktop. The sign-in page loaded quickly in the lab while transferring 1,977 KiB of third-party resources on mobile. A slow-network review of the sign-in form should include when its verification widget becomes usable.

All 18 navigations scored 100 on Lighthouse accessibility with zero failures in its scored accessibility rules. Independent axe and keyboard checks found issues outside that score. See [public journeys and accessibility](public-journeys.md).

On December 1, Google's CrUX History API returned “data not found” for both the home URL and its origin, including the all-device, phone and desktop queries. Field p75 LCP, CLS and Interaction to Next Paint (INP) therefore remain unknown. TBT measures blocking during a lab page load. INP requires actual interactions. [CrUX Vis](https://cruxvis.withgoogle.com/) · [Lab and field data](https://web.dev/articles/lab-and-field-data-differences)

## Cover image change

The first photograph still paints from server-rendered markup with an image preload. Selecting another photograph requests its image. The previous one stays visible while the next one loads. Revisiting a loaded cover works without a new download.

| Initial home visit | Before (2a53129) | After (on-demand cover loading) | Fewer image body bytes |
| --- | ---: | ---: | ---: |
| Mobile | 6 images, 822,340 B | 1 image, 175,958 B | 78.6% |
| Desktop | 6 images, 2,847,448 B | 1 image, 856,462 B | 69.9% |

Both revisions ran locally with the same Next.js image optimizer, checked-in photographs, loopback test configuration and viewport settings. The counts cover the first visit before any input. Cold browser contexts used the Playwright Chromium headless shell 151.0.7922.34. Byte counts sum Resource Timing `encodedBodySize` for the loaded cover images. This measures the change in requested image bodies. A post-release Lighthouse run is needed to measure the effect on production LCP.

To repeat the carousel check, run `pnpm test:auth:browser tests/browser/cover-rotation.spec.ts`. It delays the second download, checks that the first cover stays visible, and uses the keyboard to wrap backwards and return to the first cover. To compare byte sizes, open the same fixture route in a fresh browser context per viewport and revision, wait for the cover images to finish loading and run this in DevTools.

```js
const urls = new Set(
  Array.from(document.querySelectorAll('.home-cover img[data-nimg="fill"]'), img => img.currentSrc)
)
const covers = performance.getEntriesByType('resource').filter(entry => urls.has(entry.name))
console.table({ requests: covers.length, bytes: covers.reduce((sum, entry) => sum + entry.encodedBodySize, 0) })
```

## Repeat the production sample

The sample used Lighthouse 13.6.0, Chrome for Testing 159.0.8154.6, Node 26.11.0 and macOS 26.6.2 on an M2 Pro. Mobile used the default 412 × 823 CSS pixel viewport at DPR 1.75, simulated 150 ms RTT, 1,638 Kbps throughput and 4× CPU slowdown. Desktop used the built-in desktop preset at 1350 × 940, DPR 1, 40 ms RTT, 10,240 Kbps and 1× CPU. Browser storage was cold on every visit. CDN cache state and response times can vary.

From the repository root with Chrome installed, run the command below. If using a separate Chrome for Testing install, point `CHROME_PATH` at its executable. A synthetic loopback site's origin also works.

```sh
npm exec --yes --package=lighthouse@13.6.0 -- node scripts/measure-public-pages.mjs https://unlvmountainclub.com
```

The command runs three rounds in series, alternating mobile and desktop per route, with a fresh Chrome process each time. It blocks the Vercel Analytics endpoint and prints one JSON line per sample plus six medians. Captured HTML, screenshots, and resource URLs stay out of the output. [Measurement script](../../scripts/measure-public-pages.mjs) · [Lighthouse guide](https://developer.chrome.com/docs/lighthouse/overview)
