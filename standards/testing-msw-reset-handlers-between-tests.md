---
title: Reset Handlers Between Tests
tags: testing, msw, isolation
---

## Reset Handlers Between Tests

**Why:** A handler one test registers is still active in the next. Tests then pass or fail depending on the order they run in, and a test can pass because of a handler it never declared.

**How:** Reset the worker's handlers after every test, in the global browser setup file (listed in `setupFiles` in the vitest config) rather than in each test file, so no test file can forget.

**Incorrect (resetting in individual test files):**

```typescript
// notes.test.ts — any file that forgets this leaks into the rest
afterEach(() => worker.resetHandlers());
```

**Correct (one reset in the global setup file):**

```typescript
// tests/setup/browser.ts
import { afterEach } from "vitest";
import { worker } from "../support/msw";

// Handlers a test registers with `worker.use(...)` are removed after it, so the
// next test starts with none.
afterEach(() => {
  worker.resetHandlers();
});
```
