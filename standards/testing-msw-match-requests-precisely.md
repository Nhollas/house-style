---
title: Match Requests on What Was Sent, Not Just Where
tags: testing, msw, request-matching
---

## Match Requests on What Was Sent, Not Just Where

**Why:** A handler that matches only on method and URL answers any request to that endpoint. The test passes even if the code sends the wrong body or forgets the auth header.

**How:** When what the code sends matters, the handler only answers a request carrying it. Wrap the resolver in a matcher for the body or headers. A request that doesn't match gets no response, and the test fails (see `testing-msw-fail-on-unhandled-requests`).

- `withJsonBody` matches a subset: objects match on the keys given, at any depth, so a harmless extra field doesn't break the test. Arrays and primitives must match exactly. A request that isn't JSON, or whose JSON is malformed, doesn't match. The body stays readable for the resolver.
- `withHeaders` matches when every expected header has that exact value. Header names are case-insensitive; other headers are ignored.
- The two compose.

**Incorrect (matches on method and URL only):**

```typescript
http.post("/api/users", () => HttpResponse.json({ id: "u-1" }, { status: 201 }));
```

**Correct (only answers the request the code should send):**

```typescript
http.post(
  "/api/users",
  withHeaders(
    { Authorization: "Bearer test-token" },
    withJsonBody({ name: "Alice" }, () => HttpResponse.json({ id: "u-1" }, { status: 201 })),
  ),
);
```

The matchers:

```typescript
// tests/support/request-matchers.ts
import type { HttpResponseResolver } from "msw";

/**
 * Only runs `resolver` when the request has a JSON body containing `expected`.
 * Objects match on the keys given (extra keys are ignored, at any depth);
 * arrays and primitives must match exactly.
 *
 * A request that doesn't match falls through to the next handler.
 */
export function withJsonBody(expected: unknown, resolver: HttpResponseResolver): HttpResponseResolver {
  return async (info) => {
    const contentType = info.request.headers.get("Content-Type") ?? "";
    if (!contentType.includes("application/json")) return;

    let actual: unknown;
    try {
      actual = await info.request.clone().json();
    } catch {
      return;
    }

    if (!isSubset(actual, expected)) return;
    return resolver(info);
  };
}

/**
 * Only runs `resolver` when every header in `expected` is present with that exact value.
 * Header names are case-insensitive; other headers are ignored.
 */
export function withHeaders(expected: Record<string, string>, resolver: HttpResponseResolver): HttpResponseResolver {
  return (info) => {
    for (const [name, value] of Object.entries(expected)) {
      if (info.request.headers.get(name) !== value) return;
    }
    return resolver(info);
  };
}

function isSubset(actual: unknown, expected: unknown): boolean {
  if (expected === null || typeof expected !== "object") return actual === expected;
  if (actual === null || typeof actual !== "object") return false;

  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((item, i) => isSubset(actual[i], item))
    );
  }
  if (Array.isArray(actual)) return false;

  const record = actual as Record<string, unknown>;
  return Object.entries(expected).every(([key, value]) => key in record && isSubset(record[key], value));
}
```
