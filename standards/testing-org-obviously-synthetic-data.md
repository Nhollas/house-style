---
title: Make Test Data Obviously Synthetic
tags: testing, test-data, privacy
---

## Make Test Data Obviously Synthetic

**Why:** Test data that looks real raises a question nobody can answer by reading it: is this a real person? A plausible name, email or phone number in a test could be copied from production, so a reviewer has to wonder whether personal data has leaked into the repo. A real-looking email or host can also reach real infrastructure: a request that slips past the mock layer can hang, hit a live service or pass by accident. Values that are plainly made up, and that can't resolve, deliver or identify anyone, remove the doubt and the risk.

**How:** Use reserved values where a standard reserves them. Use plainly fake values for everything else.

| Kind | Use |
| --- | --- |
| Email addresses | `@example.com`, `@example.org`, `@example.net` (RFC 2606) |
| Hosts the code calls | `.invalid` (RFC 6761), e.g. `https://payments.invalid`. It never resolves, so a request that escapes the mock layer fails at once |
| IP addresses | `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` (RFC 5737); `2001:db8::/32` (RFC 3849) |
| UK phone numbers | Ofcom's drama ranges, e.g. `07700 900000`–`07700 900999`, `020 7946 0000`–`020 7946 0999` |
| Card numbers | The payment provider's published test numbers, e.g. Stripe's `4242 4242 4242 4242` |
| Names | `Test User`, `Test Admin`, `Test Viewer`. Never a plausible real name |
| Addresses | `1 Test Street, Testville`. Never a real street |
| IDs | Values that read as fixtures: `user-1`, `order-1` |

- Don't copy any value from production, logs, support tickets or a real account, even with edits.
- Name a value by its role in the test (`Test Admin`), not after a person.
- If a kind of value isn't in the table, make it obviously fake rather than realistic.

**Incorrect (realistic values that could belong to a real person or reach a real host):**

```typescript
function createUser(overrides?: Partial<User>): User {
  return {
    id: "8f3c2a91",
    name: "Sarah Mitchell",
    email: "sarah.mitchell@gmail.com",
    phone: "07834 562190",
    avatarUrl: "https://cdn.acme-images.com/u/8f3c2a91.png",
    ...overrides,
  };
}
```

**Correct (reserved or plainly fake values):**

```typescript
function createUser(overrides?: Partial<User>): User {
  return {
    id: "user-1",
    name: "Test User",
    email: "test.user@example.com",
    phone: "07700 900001",
    avatarUrl: "https://images.invalid/user-1.png",
    ...overrides,
  };
}
```
