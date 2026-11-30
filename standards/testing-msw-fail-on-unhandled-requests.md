---
title: Fail the Test on Any Request No Handler Answers
tags: testing, msw, network, reliability
---

## Fail the Test on Any Request No Handler Answers

**Why:** Every request a test makes should be answered by a handler that test declared. Anything else should fail the test that made it, naming the request. MSW's own option doesn't do that, in two ways:

1. **It doesn't fail the test.** `onUnhandledFrame: "error"` turns an unmocked request into a network error and logs it. A test that forgot a handler but expects an error state ("Couldn't load your items") passes.
2. **It misses declined requests.** If a handler matches the URL but declines the request (a body matcher saw the wrong body), MSW counts it as handled and sends it to the real network.

Both were checked against the example: with only `onUnhandledFrame: "error"`, a test with no GET handler that expects the error state passes, and so does a test whose POST body the matcher declines. With the catch-all below, both fail with `No handler answered: GET /api/items` and `POST /api/items`.

**How:** Pass one catch-all handler to `setupWorker`, and nothing else. Handlers a test adds with `worker.use(...)` go in front of it, so it only sees requests nothing else answered. It records them and returns a network error. The global setup file throws from `afterEach` if anything was recorded, so the test that made the request is the one that fails. `worker.resetHandlers()` keeps handlers passed to `setupWorker`, so the catch-all survives the reset between tests.

**Incorrect (relying on MSW's own option):**

```typescript
beforeAll(async () => {
  await worker.start({ onUnhandledFrame: "error", quiet: true });
});
```

**Correct:**

- [`examples/react-spa/tests/support/msw.ts`](../examples/react-spa/tests/support/msw.ts): the worker and its `noHandlerAnswered` catch-all.
- [`examples/react-spa/tests/setup/browser.ts`](../examples/react-spa/tests/setup/browser.ts): the `afterEach` that fails the test.
- [`examples/react-spa/tests/support/msw.test.tsx`](../examples/react-spa/tests/support/msw.test.tsx): shows the catch-all records unmatched and declined requests, and survives the reset.
