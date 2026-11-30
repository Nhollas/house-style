import { afterAll, afterEach, beforeAll } from "vitest";
import { unanswered, worker } from "../support/msw";

beforeAll(async () => {
  await worker.start({ quiet: true });
});

afterEach(() => {
  // Drop the handlers this test added. The catch-all was passed to setupWorker,
  // so it survives the reset.
  worker.resetHandlers();

  // Fail the test that made a request nothing answered, and name the request.
  if (unanswered.length > 0) {
    throw new Error(`No handler answered:\n${unanswered.splice(0).join("\n")}`);
  }
});

afterAll(() => {
  worker.stop();
});
