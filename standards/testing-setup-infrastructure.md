---
title: Set Up Test Infrastructure
tags: testing, setup, vitest, playwright, msw
---

## Set Up Test Infrastructure

**Why:** Vitest browser mode, its Playwright integration, and the React rendering package are relatively new — getting the wrong packages or import paths produces confusing errors at startup. This page gives the exact packages, configuration, and setup files needed so test infrastructure works on the first run.

**How:** Install the required packages, create a dual-project vitest config, a browser setup file for MSW lifecycle, and a shared MSW module. Every import path below is authoritative — do not substitute alternatives.

### 1. Install packages

```bash
npm install -D vitest @vitest/browser-playwright playwright vitest-browser-react @vitejs/plugin-react msw
```

| Package | Purpose |
|---------|---------|
| `vitest` | Test runner |
| `@vitest/browser-playwright` | Playwright provider for Vitest browser mode |
| `playwright` | Browser engine (peer dependency of the provider) |
| `vitest-browser-react` | `render()` for React components in browser tests |
| `@vitejs/plugin-react` | JSX/TSX transform in the browser project |
| `msw` | Network-level API mocking via Service Worker |

### 2. Create vitest config

```typescript
// vitest.config.ts
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { msw } from "msw/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    silent: "passed-only",
    clearMocks: true,
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
      {
        extends: true,
        // Serves mockServiceWorker.js from the installed msw; Vitest 5 can't load the worker without it.
        plugins: [react(), msw({ mode: "worker-only" })],
        test: {
          name: "browser",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["tests/setup/browser.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              { browser: "chromium", viewport: { width: 1280, height: 720 } },
            ],
          },
        },
      },
    ],
  },
});
```

### 3. Create shared MSW module

The worker is a named export with one catch-all handler and nothing else, so every file imports it from the same place. See `testing-msw-fail-on-unhandled-requests` for why the catch-all is there.

```typescript
// tests/support/msw.ts
import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";

export const unanswered: string[] = [];

const noHandlerAnswered = http.all("*", ({ request }) => {
  unanswered.push(`${request.method} ${new URL(request.url).pathname}`);
  return HttpResponse.error();
});

export const worker = setupWorker(noHandlerAnswered);
```

Request matchers (`withJsonBody`, `withHeaders`) live beside it. See `testing-msw-match-requests-precisely`.

### 4. Create browser setup file

This file runs before every browser test. It starts the worker, fails the test on any request no handler answered, resets handlers after each test, and stops the worker at the end.

```typescript
// tests/setup/browser.ts
import { afterAll, afterEach, beforeAll } from "vitest";
import { unanswered, worker } from "../support/msw";

beforeAll(async () => {
  await worker.start({ quiet: true });
});

afterEach(() => {
  worker.resetHandlers();
  if (unanswered.length > 0) {
    throw new Error(`No handler answered:\n${unanswered.splice(0).join("\n")}`);
  }
});

afterAll(() => {
  worker.stop();
});
```

### 5. Directory structure

```
project-root/
├── vitest.config.ts
├── tests/
│   ├── setup/
│   │   └── browser.ts          # MSW lifecycle (step 4)
│   └── support/
│       └── msw.ts              # worker + request matchers (step 3)
└── src/
    └── components/
        ├── my-component.tsx
        └── my-component.test.tsx   # Colocated browser test
```

Page objects and factory functions go in `tests/support/` when shared across test files, or next to the test file when used by a single test.

### Import quick-reference

These are the correct import paths for all test code:

```typescript
// Vitest core
import { describe, test, expect, vi, beforeAll, afterEach, afterAll } from "vitest";
import { page } from "vitest/browser";            // Browser page instance
import type { LocatorSelectors } from "vitest/browser"; // Type for page object params

// React rendering in browser tests
import { render } from "vitest-browser-react";

// MSW
import { http, HttpResponse } from "msw";
import type { HttpResponseResolver } from "msw";
import { setupWorker } from "msw/browser";

// Shared test support (relative paths vary)
import { worker, withJsonBody } from "<path-to>/tests/support/msw";
```
