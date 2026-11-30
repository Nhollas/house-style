---
title: Share Handler Factories, Not Default Handlers
tags: testing, msw, handlers, factories
---

## Share Handler Factories, Not Default Handlers

**Why:** Many tests mock the same endpoint and differ only in the response. Writing `http.get(...)` out in every test duplicates the URL and response shape, and the copies drift. A global set of default handlers removes the duplication but hides what each test depends on, and tends to grow branches to serve every scenario.

**How:** One function per endpoint in a `*.handlers.ts` file. It takes the response data as arguments, with sensible defaults, and returns a handler. It knows nothing about who calls it. Each test registers exactly the handlers it needs with `worker.use(...)`. Nothing is registered by default. Keep a factory beside the tests that use it; move it somewhere shared once a second feature needs it.

**Incorrect (one shared handler that branches per scenario):**

```typescript
http.get("/api/users", ({ request }) => {
  if (new URL(request.url).searchParams.get("error")) return HttpResponse.error();
  return HttpResponse.json([{ id: "u-1", name: "Alice" }]);
});
```

**Correct (a factory per endpoint, registered per test):**

```typescript
// users.handlers.ts
import { http, HttpResponse } from "msw";
import type { User } from "./users";

let nextId = 1;

/** Test data with defaults; override only what the test cares about. */
export function buildUser(overrides: Partial<User> = {}): User {
  return { id: `user-${nextId++}`, name: "Test User", ...overrides };
}

/** GET /api/users answers with `users`. Knows nothing about which test calls it. */
export function usersHandler(users: User[] = [buildUser()]) {
  return http.get("/api/users", () => HttpResponse.json(users));
}

/** GET /api/users fails with `status`. */
export function usersFailureHandler(status = 500) {
  return http.get("/api/users", () => new HttpResponse(null, { status }));
}
```

```typescript
// users.test.ts
test("returns the users the API lists", async () => {
  worker.use(usersHandler([buildUser({ name: "Alice" }), buildUser({ name: "Bob" })]));

  const users = await fetchUsers();

  expect(users.map((user) => user.name)).toEqual(["Alice", "Bob"]);
});

test("returns an empty list when there are no users", async () => {
  worker.use(usersHandler([]));

  expect(await fetchUsers()).toEqual([]);
});

test("throws when the API fails", async () => {
  worker.use(usersFailureHandler(503));

  await expect(fetchUsers()).rejects.toThrow("503");
});
```
