import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";

/** Requests no test handler answered, as "METHOD /path". Checked after every test. */
export const unanswered: string[] = [];

// The only handler registered up front, so it's always tried last. A request
// reaches it when no test handler answered: none matched the URL, or one matched
// but declined (e.g. withJsonBody saw a different body).
const noHandlerAnswered = http.all("*", ({ request }) => {
  unanswered.push(`${request.method} ${new URL(request.url).pathname}`);
  return HttpResponse.error();
});

export const worker = setupWorker(noHandlerAnswered);
