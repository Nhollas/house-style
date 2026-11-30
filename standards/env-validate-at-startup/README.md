---
title: Validate the Environment at Startup
tags: env, config, validation, zod, startup
---

## Validate the Environment at Startup

**Why:** Code that reads `process.env.X` wherever it needs it turns a missing or malformed variable into a confusing failure at request time, often in production, far from the cause. Every value is `string | undefined`, so each call site parses and defaults on its own. A shared `env` module imported everywhere fixes the parsing but still hides a global dependency in every file that uses it, and tests have to work around it.

**How:** Declare every variable the service uses in one schema. Each entry point parses it once, before serving, and fails fast with an error naming every bad variable, never their values, since they are often secrets. The entry point then passes the config it needs down as arguments. Only entry points touch `process.env`; nothing imports a global `env`. Tests build config with `createEnv(schema, { ... })` from a plain object, and never mutate `process.env`.

Not covered: loading `.env` files (use Node's `--env-file` or the framework) and client-side variables.

## Code

Copy these into the app and own them:

- [`create-env.ts`](create-env.ts): `createEnv(schema, source)`. Parses, and throws one error listing every bad variable by name. No side effects.
- [`create-env.test.ts`](create-env.test.ts): tests for `createEnv`. They use their own schema, so they keep passing as the app's schema changes.
- [`env.ts`](env.ts): the app's schema and `Env` type. Add variables here; that's the only edit most apps need. It doesn't parse on import.

Safe to change: the schema, freely, and the error wording, as long as values stay out of it.

**Incorrect (read and parsed at each call site):**

```typescript
// somewhere deep in a request handler
const port = Number(process.env.PORT) || 3000;
const db = connect(process.env.DATABASE_URL!); // fails here, on the first request
```

**Incorrect (a global env imported everywhere):**

```typescript
// users/repository.ts
import { env } from "../env.js"; // hidden dependency; parsed whenever this is first imported

const db = connect(env.DATABASE_URL);
```

**Correct (parsed in the entry point, passed down):**

```typescript
// env.ts
import { z } from "zod";

export const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  SESSION_SECRET: z.string().min(32),
});

export type Env = z.output<typeof schema>;
```

```typescript
// main.ts
import { createEnv } from "./create-env.js";
import { schema } from "./env.js";

const env = createEnv(schema, process.env); // a bad environment stops here, before serving

const app = createApp({
  db: connect(env.DATABASE_URL),
  sessionSecret: env.SESSION_SECRET,
});
app.listen(env.PORT);
```
