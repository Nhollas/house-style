# React SPA example

A small shopping list app that applies every frontend testing standard in [`../../standards`](../../standards/README.md). The standards say why; this shows how, in code that is typechecked and tested.

It uses Vitest browser mode (Playwright, headless Chromium), MSW 3 for the network, `vitest-browser-react` to render, and TanStack Query for data fetching.

```bash
pnpm install
pnpm test        # unit tests in Node, component tests in Chromium
pnpm typecheck
```

## Where each standard is applied

| File | Standards |
| --- | --- |
| [`vitest.config.ts`](vitest.config.ts) | [Use Vitest projects](../../standards/testing-setup-vitest-projects.md) |
| [`tests/support/msw.ts`](tests/support/msw.ts) | [Fail on unanswered requests](../../standards/testing-msw-fail-on-unhandled-requests.md) |
| [`tests/setup/browser.ts`](tests/setup/browser.ts) | [Fail on unanswered requests](../../standards/testing-msw-fail-on-unhandled-requests.md), [Reset handlers](../../standards/testing-msw-reset-handlers-between-tests.md) |
| [`tests/support/msw.test.tsx`](tests/support/msw.test.tsx) | Proves the catch-all records both kinds of unanswered request and survives the reset |
| [`tests/support/request-matchers.ts`](tests/support/request-matchers.ts) | [Match requests precisely](../../standards/testing-msw-match-requests-precisely.md) |
| [`src/items/items.handlers.ts`](src/items/items.handlers.ts) | [Handler factories](../../standards/testing-msw-share-handler-factories.md), [Factory functions](../../standards/testing-org-factory-functions.md), [Obviously synthetic data](../../standards/testing-org-obviously-synthetic-data.md) |
| [`src/items/items.page.ts`](src/items/items.page.ts) | [New page object](../../standards/testing-page-objects-new-object.md), [Method naming](../../standards/testing-page-objects-method-naming.md), [Scoped locators](../../standards/testing-page-objects-scoped-locators.md), [Locate by role](../../standards/testing-locators-use-roles.md) |
| [`src/items/items.test.tsx`](src/items/items.test.tsx) | [Behaviour names](../../standards/testing-org-behavior-names.md), [Colocate tests](../../standards/testing-org-colocate-tests.md); handlers registered first, then `render` inline with providers built in the file |
| [`src/items/format-item-count.test.ts`](src/items/format-item-count.test.ts) | A `*.test.ts` file, so it runs in the Node `unit` project |

## Setting this up in a new app

Install:

```bash
pnpm add -D vitest @vitest/browser-playwright playwright vitest-browser-react @vitejs/plugin-react msw
```

| Package | Purpose |
| --- | --- |
| `vitest` | Test runner |
| `@vitest/browser-playwright` | Playwright provider for browser mode |
| `playwright` | Browser engine (peer of the provider) |
| `vitest-browser-react` | `render()` for React components in browser tests |
| `@vitejs/plugin-react` | JSX transform in the browser project |
| `msw` | Network mocking; `msw/vite` serves its worker script to the browser project |

Then copy `vitest.config.ts`, `tests/setup/browser.ts`, `tests/support/msw.ts` and `tests/support/request-matchers.ts`, and adjust the `include` globs.

Layout:

```
vitest.config.ts
tests/
  setup/browser.ts            # MSW lifecycle, runs before every browser test
  support/msw.ts              # worker and catch-all
  support/request-matchers.ts # withJsonBody
src/items/
  items.tsx
  items.test.tsx              # browser test, next to the component
  items.handlers.ts           # handler and data factories for this feature
  items.page.ts               # page object for this feature
```

Handler factories and page objects live next to the feature that uses them. Move one to `tests/support/` once a second feature needs it.

Import paths, since the wrong ones give confusing errors:

```typescript
import { describe, test, expect } from "vitest";
import type { LocatorSelectors } from "vitest/browser";
import { render } from "vitest-browser-react";
import { http, HttpResponse, type HttpResponseResolver } from "msw";
import { setupWorker } from "msw/browser";
import { msw } from "msw/vite";
```
