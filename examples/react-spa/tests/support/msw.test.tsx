import { http, HttpResponse } from "msw";
import { describe, expect, test } from "vitest";
import { unanswered, worker } from "./msw";
import { withJsonBody } from "./request-matchers";

// Each test makes a request nothing answers, checks the catch-all recorded it,
// then clears the record so the global afterEach doesn't fail this test.
describe("catch-all handler", () => {
  test("records a request no handler matched", async () => {
    await expect(fetch("/api/not-mocked")).rejects.toThrow();

    expect(unanswered.splice(0)).toEqual(["GET /api/not-mocked"]);
  });

  test("records a request a handler matched but declined", async () => {
    worker.use(http.post("/api/items", withJsonBody({ name: "Test Milk" }, () => HttpResponse.json({}))));

    await expect(
      fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Test Bread" }),
      }),
    ).rejects.toThrow();

    expect(unanswered.splice(0)).toEqual(["POST /api/items"]);
  });

  test("survives the reset between tests", async () => {
    await expect(fetch("/api/after-reset")).rejects.toThrow();

    expect(unanswered.splice(0)).toEqual(["GET /api/after-reset"]);
  });
});
