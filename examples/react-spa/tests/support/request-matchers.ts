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
