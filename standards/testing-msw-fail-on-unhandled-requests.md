---
title: Fail the Test on Any Request No Handler Answers
tags: testing, msw, network, reliability
---

## Fail the Test on Any Request No Handler Answers

**Why:** A test makes a request nobody mocked. MSW turns it into a network error, so a test that expects an error state can pass by accident. Worse, if a handler matches the URL but declines the request (a body matcher saw the wrong body), MSW sends it on to the real network. Every request a test makes should be answered by a handler that test declared; anything else should fail the test that made it, naming the request.

**How:** Register one catch-all handler when creating the worker, and nothing else. Handlers a test adds with `worker.use(...)` go in front of it, so it only sees requests nothing else answered. It records them, and the global setup file throws from `afterEach` if anything was recorded, so the test that made the request is the one that fails. `worker.resetHandlers()` keeps handlers passed to `setupWorker`, so the catch-all survives the reset between tests.

**Incorrect (relying on MSW's own option):**

```typescript
// On MSW 3 this only logs: the unmocked request gets a 500 and the test still passes.
// A request a body matcher declines isn't covered at all; it goes to the real network.
beforeAll(async () => {
  await worker.start({ onUnhandledFrame: "error", quiet: true });
});
```

**Correct (catch-all handler, checked after each test):**

```typescript
// tests/support/msw.ts
import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";

export const unanswered: string[] = [];

// The only handler registered up front, and always the last one tried. A
// request reaches it when no test handler answered: none matched, or one
// matched but declined (e.g. withJsonBody saw a different body).
const noHandlerAnswered = http.all("*", ({ request }) => {
  unanswered.push(`${request.method} ${new URL(request.url).pathname}`);
  return HttpResponse.error();
});

export const worker = setupWorker(noHandlerAnswered);
```

```typescript
// tests/setup/browser.ts
import { afterAll, afterEach, beforeAll } from "vitest";
import { unanswered, worker } from "../support/msw";

beforeAll(async () => {
  await worker.start({ quiet: true });
});

afterEach(() => {
  if (unanswered.length > 0) {
    throw new Error(`No handler answered:\n${unanswered.splice(0).join("\n")}`);
  }
});

afterAll(() => {
  worker.stop();
});
```
