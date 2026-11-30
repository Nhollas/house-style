---
title: Use Vitest Projects, Not Several Config Files
tags: testing, setup, vitest
---

## Use Vitest Projects, Not Several Config Files

**Why:** Different tests need different environments: pure logic runs fastest in Node, components need a real browser. Splitting that across `vitest.unit.config.ts`, `vitest.browser.config.ts` and a script per file means shared settings get copied and drift, one `vitest` command doesn't run everything, and editors and CI each have to know which config goes with which file.

**How:** One `vitest.config.ts` with a `projects` entry per environment. Shared settings go at the top level and each project uses `extends: true` to inherit them. Route files to a project with `include` globs, so where a test runs follows from its file name, not from which command you typed. A common split is `*.test.ts` in Node and `*.test.tsx` in the browser.

**Incorrect (a config file per environment):**

```
vitest.unit.config.ts      # environment: "node"
vitest.browser.config.ts   # browser: { enabled: true }, copies clearMocks etc.
package.json               # "test:unit": "vitest -c vitest.unit.config.ts", "test:browser": ...
```

**Correct:** [`examples/react-spa/vitest.config.ts`](../examples/react-spa/vitest.config.ts). `unit` and `browser` projects in one file, sharing `clearMocks` and `restoreMocks`; `vitest run` runs both.
