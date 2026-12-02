# Registration demo

The [engineering walkthrough](https://danielvaldecantos.com/mountain-club.html) shows a synthetic trip from planning through a waitlist offer. [Offline copy](https://github.com/danielbuva/mtn-club/tree/reviewer-walkthrough)

![A one-seat test trip with one offered seat and zero confirmed seats](seat-offer.png)

## Reproduce locally

Follow the [integration setup](../../tests/integration/README.md). Start the local app with `node tests/registration/start-app.mjs` and open `http://127.0.0.1:3140/form-lab` to try forms with simulated saves. Stop that server before the browser test.

```sh
pnpm test:registration:browser --grep 'register, waitlist, organizer offer'
```

The [test](../../tests/registration/browser/registration.spec.ts) checks the waitlist, lapsed offers, acceptance, and restricted roster export. It creates synthetic accounts and writes screenshots under `test-results/registration/`.
