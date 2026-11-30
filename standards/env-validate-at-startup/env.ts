import { z } from "zod";

/**
 * Every variable the service reads, declared in one place. Coercion and
 * defaults live here, not at each call site. Nothing is parsed on import:
 * the entry point calls `createEnv(schema, process.env)`.
 */
export const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type Env = z.output<typeof schema>;
