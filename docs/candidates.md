# Standards candidates

Patterns found in my repos that could become standards. Each one is open until it's written up as a rule in `standards/`.

Survey of 39 TypeScript repos (GitHub and GitLab, plus Jobby's C# and Go), November 2026. Read-only; nothing was run. **Seen in** lists repos newest first; a single repo is still listed if the pattern looked deliberate. Where repos disagree, the newest wins unless an open question says otherwise.

How recent each repo's code is, roughly: milk-and-wine, agent-graph, product-vision-videos (Oct–Nov 2026) → Jobby's Go port, code-mode-database, meridian, local-agents, ts-oxc-template, managed-agents-poc (Jul–Sep 2026) → fanvue-feedback, auto-vote-craft (May 2026) → the rest (2024–2025). pr-review-agents was pushed recently but its code is older than local-agents.

---

## Open questions

These need a decision before the related candidates or existing standards can settle.

1. **Fixtures for backend tests vs render inline.** milk-and-wine (newest) builds the app, fakes and database through Vitest `test.extend` fixtures, enforced by lint. local-agents exposes a `mount()` from a fixture that the test calls after registering handlers. Both clash with `testing-org-render-inline`. Recommendation: keep render-inline for UI, and add a separate rule that fixtures may provide dependencies but the test triggers rendering or app start.
2. **Where env is parsed.** Decided: parse in each entry point and pass config down. `env-validate-at-startup` now says so.
3. **A per-upstream "happy path" baseline in MSW.** managed-agents-poc registers a `happyPath()` per upstream in each test, then overrides one endpoint. Close to, but not quite, "no default handlers".
4. **Comments.** agent-graph and product-vision-videos ban inline comments; milk-and-wine caps them at two lines. Pick one.
5. **Error body shape.** local-agents, agent-graph and managed-agents return RFC 9457 problem+json; milk-and-wine returns a plain `{ error: code }`. Both agree on a stable code per refusal.
6. **Branded primitives.** Used in local-agents, auto-vote-craft and domain-driven-design, but milk-and-wine (newest) uses plain strings. Dropped or just not needed there?

---

## Errors and outcomes

### Return expected outcomes as a union; throw only for bugs

**Why:** When an outcome the caller must handle, such as "name already taken", is thrown, nothing in the signature says it can happen. Callers wrap calls in `try/catch` with `instanceof`, the compiler can't tell them when they've missed a case, and a broad `catch` also swallows real bugs, so a defect gets counted as an ordinary failure. Every outcome a caller is expected to handle belongs in the return type.

**How:** One named union per operation (`{ kind: "lent" } | { kind: "already-on-loan" }`), handled with an exhaustive `switch`. Infrastructure faults the caller can't act on still throw.

**Seen in:** milk-and-wine (ADR 4), agent-graph, Jobby (Go), code-mode-database, managed-agents-poc, local-agents, ts-oxc-template, domain-driven-design. auto-vote-craft states the rule but still throws error classes.

### Turn outcomes into HTTP responses in one place, and make unknown errors an opaque 500

**Why:** If each handler or domain function picks its own status codes, the same failure gets different responses on different endpoints, and the status logic is spread across layers. An unexpected error can also leak a database or library message to the client. With one mapping over an exhaustive switch, every status is visible in one place, the compiler flags an unmapped outcome, and anything else is a plain 500 with the cause logged, not returned.

**How:** Domain code returns outcomes; only the HTTP handler maps them to statuses. Log details for 5xx only.

**Seen in:** agent-graph, Jobby (Go), managed-agents-poc, local-agents, ts-oxc-template.

### Give every API error a stable, machine-readable code

**Why:** A client that matches on error prose or on the status alone breaks when the copy changes, and can't tell two 409s apart (copy on loan vs already returned). A stable code per refusal, plus the data the client needs to render it, lets the client show a precise message without rebuilding the server's rule.

**Seen in:** milk-and-wine, local-agents, auto-vote-craft. See open question 5.

### Answer 404 for another user's resource, with the same body as a real not-found

**Why:** If another user's resource returns 401 or 403, an attacker can tell it exists by trying IDs until the response changes. 401 is also wrong for an authenticated request: it tells the client to refresh its token. A 404 identical to a missing resource reveals nothing.

**Seen in:** Jobby (Go port fixed this deliberately; the C# version returned 401).

### Let optional features degrade quietly, and do slow follow-up work after the response

**Why:** If duplicate detection or an embedding call fails, the user still needs to submit their feedback. Letting a nice-to-have throw breaks the core flow, and doing slow work before responding makes every submit wait for it.

**Seen in:** fanvue-feedback (`after()`), Flaggy.

---

## Architecture and seams

### Build the app in a pure factory that takes its dependencies; wire real ones only in `main`

**Why:** An app that imports its own database, clients and config at module load, or reads env, starts telemetry or opens a port while being built, can't be run in a test without the real things or module mocks. A factory that takes `{ db, client, clock, config }` lets tests build the same app production uses, with fakes, and drive it over HTTP in-process. The wiring of real dependencies lives in one obvious place.

**Seen in:** milk-and-wine, agent-graph, Jobby (Go `run(ctx)`), auto-vote-craft, ts-oxc-template, express-playground.

### Pass time, IDs, randomness and I/O in; never read them inside logic

**Why:** Code that calls `Date.now()`, `Math.random()`, `setTimeout` or `process.stdout` itself can only be tested by faking globals. Tests either skip checking timestamps or allow a window, date boundaries (month end, UTC vs local) go unchecked, and real waits make tests slow and flaky. A clock passed in lets a test say "today is 2026-03-17" in one line and compare exactly.

**How:** Defaulted parameters or constructor arguments. managed-agents-poc bans the ambient versions with lint.

**Seen in:** milk-and-wine, Jobby (C# and Go), meridian, local-agents, managed-agents-poc, fanvue-feedback, auto-vote-craft, domain-driven-design, pr-review-agents.

### Call each external system only through its own client, and fake that client in unit tests

**Why:** If `fetch` or an SDK can be called from anywhere, every test of business logic needs HTTP interception, and the shape of someone else's API leaks into code that shouldn't care. One small client per system means unit tests swap in an in-memory fake, and only the client's own tests deal with the wire format.

**Seen in:** milk-and-wine (lint-enforced, `*-client.ts`), local-agents, meridian, auto-vote-craft (Stripe only), playwright-hero, artisan-tester.

### Send every outbound call through one seam that owns timeouts, retries, spans and response parsing

**Why:** When each client calls `fetch` directly, every call site decides timeouts, retries and error shapes for itself, some calls go untraced, and a slow upstream is invisible. A response cast to a type flows into the app as a lie and fails far from the call. One wrapper gives every client the same behaviour by default and returns only data that passed a schema.

**How:** A base client that takes a schema per request, retries 429/5xx honouring `Retry-After`, and names the service, method and path in errors. agent-graph blocks raw `fetch` with lint.

**Seen in:** agent-graph, local-agents, managed-agents-poc, ts-oxc-template.

### Keep the domain free of I/O, and let the consumer declare the interface it needs

**Why:** When the domain imports the database or HTTP layer, its rules can't be tested without them, and a storage change can break a rule. A generic repository published by the storage layer makes every consumer depend on methods it never calls, and every fake implement them. A small interface owned by the code that uses it keeps dependencies pointing inward.

**Seen in:** Jobby (Go moved the interface to the consumer), agentic-regulated-framework, code-mode-database.

### Pass dependencies as plain arguments, not through a container or mediator

**Why:** With a DI container or mediator, a forgotten registration is found at runtime, on the first request that needs it, and following a request means tracing indirection that never chose anything dynamically. Plain arguments turn missing wiring into a compile error.

**Seen in:** Jobby (Go README explicitly drops MediatR, AutoMapper and the container).

### Enforce module boundaries with a lint rule

**Why:** A dependency rule written in a README gets broken by the first convenient import, and nobody notices until the modules are tangled. A lint rule fails the import on commit, with a message naming the rule.

**Seen in:** agent-graph (full module graph), agentic-regulated-framework. The older feature-index style (Flaggy, merge-lens, MovieSearchTask) has been dropped in the newest UI repos.

### Make invalid states unrepresentable

**Why:** One type with an enum, nullable fields and boolean flags hides several types. Every function then accepts any variant and has to guard or throw at runtime. If a pure function needs `try/catch` or null checks, the model already allowed a state that shouldn't exist.

**Seen in:** auto-vote-craft, domain-driven-design, design-system-playground (either-or props as a union with `never`).

### Create child records through their parent

**Why:** If a child can be built on its own, a caller can forget to copy the owner ID or parent reference, and the record ends up orphaned or visible to the wrong user. Creating children only through the parent sets those fields in one place and lets the parent enforce its rules.

**Seen in:** Jobby (C# and Go).

### Let the database enforce invariants that a race can break

**Why:** An app-level "is this copy already on loan?" check passes for two requests that arrive together, so both lend the same copy. Only a database constraint holds across processes. The app should still turn the violation into the normal refusal.

**Seen in:** milk-and-wine.

### Make at-least-once handlers safe with conditional writes, not locks

**Why:** Queues and webhooks redeliver, and several workers can pick up the same item. Locks bring their own failures (expiry mid-work, orphaned after a crash) and a second piece of state. A compare-and-set on the record gives exclusion, idempotency and crash recovery in one place.

**Seen in:** managed-agents-poc, agentic-regulated-framework.

### Recover stale state on startup and drain on shutdown

**Why:** A process that dies mid-run leaves rows marked `running` that nothing picks up again, and a deploy without signal handling drops in-flight work. A recovery pass before the first tick makes restarting safe, and a bounded drain on shutdown finishes what's in flight.

**Seen in:** local-agents, Jobby (Go graceful shutdown).

### Prefer the breaking change while nothing depends on you

**Why:** Migrations, compatibility layers and deprecated paths protect users. With no users they protect nothing, and leave a second way to do everything for people and agents to trip over.

**Seen in:** milk-and-wine, agent-graph, product-vision-videos, local-agents, auto-vote-craft.

---

## API and data

### Parse every input at the boundary, database rows included

**Why:** Env and HTTP bodies were already parsed, but rows from the database were cast to a hand-written type, which repeats the `CREATE TABLE` and lets drift go unnoticed. Anything taken on trust fails later, far from where it came in. Parsing at the edge makes a bad value fail there.

**Seen in:** milk-and-wine, local-agents (external responses), auto-vote-craft, domain-driven-design.

### Validate request bodies at the edge and reject with 422 listing the issues

**Why:** A handler that trusts `await request.json()` fails deep in the logic as a confusing 500, or writes bad data. Parsing before the handler runs gives it a typed value and gives the caller a 422 naming each bad field, so client mistakes are never reported as server errors. Keeping 400 (can't parse), 413 (too big) and 422 (parsed but invalid) distinct tells the client which mistake it made.

**How:** A `withValidation(handler, schema)` wrapper, or one error handler that maps zod failures. Jobby's Go port also rejects unknown fields and caps body size.

**Seen in:** Jobby (Go), local-agents, fanvue-feedback, playwright-hero, artisan-tester, express-playground, MovieSearchTask, create-nhollas-app.

### Validate API responses on the client with a schema shared with the route

**Why:** A client that casts `await res.json()` believes whatever the server sent, so a broken response fails far from the fetch. One schema next to the route, `satisfies` on the server and `.parse` on the client, keeps both sides on one definition.

**Seen in:** fanvue-feedback.

### Map domain objects to response shapes with hand-written functions

**Why:** A mapping library binds fields by name at runtime, so renaming a domain field silently drops it from the response unless there's a config test. A plain function turns the rename into a type error and shows exactly what the client sees.

**Seen in:** Jobby (Go replaced AutoMapper).

### Use prefixed, random public IDs

**Why:** Sequential IDs or bare GUIDs in URLs reveal row counts, can be enumerated, and say nothing about what they refer to when they turn up in a log. A type prefix plus random characters (`bo_Xk3-a9Qz_Lp2`) is unguessable and self-describing.

**Seen in:** Jobby (C# and Go).

### Define an event stream as one discriminated union with sequence numbers, and replay on reconnect

**Why:** A live view that only gets events sent after it connects loses everything during a reconnect or page load, and without one schema the server and client drift. A `seq` on every event lets the endpoint replay from `Last-Event-ID`.

**Seen in:** local-agents, meridian. pr-review-agents' one fix commit is the race this solves.

### Verify webhooks in constant time, return 202, and queue the work

**Why:** A sender times out and retries if the handler waits for a long job, so work gets duplicated. Comparing signatures with `===` leaks timing. Verify the raw bytes with `timingSafeEqual`, answer 202 at once, and run the work on a bounded queue.

**Seen in:** pr-review-agents. local-agents switched to polling instead, so it exposes nothing publicly.

### Embed migrations and run them at startup under a lock

**Why:** A migration step separate from deploys can be forgotten or run against the wrong version, and two instances starting together can both apply it. Embedded migrations in one transaction under an advisory lock make startup safe to repeat.

**Seen in:** Jobby (Go).

### Keep enum names in one list and treat stored values as append-only

**Why:** An enum plus a separate name map have to be kept in sync by hand, and inserting a value in the middle breaks stored numbers. One ordered list, from which validity and display names are derived, removes the second copy.

**Seen in:** Jobby (Go).

---

## Config

### Map environment variables to a domain-shaped config, with no defaults for required settings

**Why:** Passing raw `PORT` and `CODER_URL` strings around ties every module to the deployment's variable names, and a default on a required URL means a missing setting silently falls back. Mapping once into `config.coder.baseUrl` means a rename touches one file, and the startup error lists every bad setting at once, by name only.

**Seen in:** agent-graph, milk-and-wine, Jobby (Go reports all missing variables at once). Extends `env-validate-at-startup`.

### Split server and client env in Next, and name public variables explicitly

**Why:** Next only inlines `process.env.NEXT_PUBLIC_X` when the code says it literally, so `schema.parse(process.env)` in a client bundle sees an empty object. Importing the server env into a client component pulls secrets into the bundle.

**Seen in:** playwright-hero, artisan-tester, step-guard-playground.

### Validate config files strictly and check cross-references at load

**Why:** A loose schema silently ignores a typo'd key (`max_concurent`), and a reference to a step that hasn't run yet only fails mid-run, after cloning and spending tokens. `.strict()` objects and a reference check fail at startup, naming the field.

**Seen in:** local-agents.

### Fail the deploy when telemetry isn't configured; leave it out locally

**Why:** Instrumentation that quietly no-ops without an endpoint gives a system that looks healthy and is unobservable, and you find out when you go looking for a signal that was never sent.

**Seen in:** managed-agents-poc.

### Classify credentials by blast radius; wrap secrets in a redacting type

**Why:** Treating every token the same either over-engineers low-risk ones or under-protects high-risk ones, and credential headers the framework doesn't know about leak into exported spans.

**Seen in:** managed-agents-poc, agent-graph (redacts tokens from errors).

---

## Testing

### Name test levels for what's real at the edge, and put the level in the file name

**Why:** Without named levels, each test decides for itself what is real, so a "unit" test may hit MSW and a service test may stub half the app. A wire-format change then breaks tests that never cared about it. Naming each level for what stands in for systems we don't own tells a reader, the runner and lint what a test can prove, from the file name alone.

**How:** e.g. unit / boundary (or adapter-integration) / service. Only the boundary level asserts wire formats. Keep a fast tier that needs no infrastructure.

**Seen in:** milk-and-wine, agent-graph, local-agents, meridian, Jobby (Go fast vs container tier), auto-vote-craft. Extends `testing-setup-dual-projects` for backends.

### If a test needs module mocks, real waits or global state, change the code

**Why:** `vi.mock("./db.ts")` replaces a module by path, so a renamed export or changed signature leaves the test green while production breaks, and the test passes against a fake the real code never sees. Sleeps make tests slow and flaky. Each is a sign the code has no seam where the test needs one; adding a parameter fixes it for every later test.

**How:** Hand-written fakes typed as the real interface. agent-graph and milk-and-wine ban `vi.mock` and real timers with lint.

**Seen in:** milk-and-wine, agent-graph, local-agents, meridian, fanvue-feedback (server actions passed in through context). pr-review-agents and Flaggy are the older style.

### Put the LLM behind a port and script it in tests

**Why:** A test that calls the real model is slow, costs money and answers differently each run, so it can't check orchestration. Mocking the SDK couples the test to its call shape. A small interface you own lets a test script the messages and tool calls and check what the app did with them.

**Seen in:** local-agents, meridian.

### Test against a real database, and reset at the start of each test

**Why:** Mocked repositories miss SQL mistakes, constraint failures and mapping bugs, which is where a data API usually breaks. Wiping at the end of a test leaves nothing to inspect when it fails; wiping at the start keeps the failed rows and still gives the next test a clean slate.

**Seen in:** Jobby (Go, Postgres in a container), auto-vote-craft (PGlite with real migrations), milk-and-wine (in-memory SQLite).

### Test auth by signing real tokens with a test key

**Why:** A test-only auth bypass means the real verifier never runs, so a broken issuer, expiry or algorithm check ships without a failing test. Signing genuine tokens with a key the server trusts runs the real check on every request, and each way a token can be bad gets its own test.

**Seen in:** Jobby (C# and Go).

### Write literal expected values; never build them from the code under test

**Why:** A test that imports the route constant, response type or request type it's checking agrees with the code even when both are wrong, so a renamed field goes through green while every real client breaks. Writing the path, body and response out makes the test a second, independent statement of the contract.

**Seen in:** milk-and-wine, Jobby (Go request bodies as plain maps).

### Keep test bodies flat: no loops or branches

**Why:** A loop or `if` in a test makes the reader trace code to know what was checked, and a branch can skip the assertion entirely. Cases that differ only in data belong in a table.

**Seen in:** milk-and-wine.

### Check that tests catch bugs, one mutant per requirement

**Why:** Green tests and coverage don't show that a test would fail if the behaviour broke. A small realistic mutant for each requirement, kept and replayed, shows which promise has a test too weak to protect it.

**Seen in:** milk-and-wine.

### Assert on logs and telemetry as behaviour

**Why:** A global logger can't be inspected, so "logs a failed reminder" goes untested, and when telemetry is the only health signal a missing span attribute is a real bug found only when someone goes looking. Inject the logger, log named events with fields, and assert on them.

**Seen in:** milk-and-wine, managed-agents-poc.

### Fake external systems at their wire API, and test the fake through the production client

**Why:** A fake at your own port tests nothing about the real client, and a fake never checked against the client drifts from the contract. Faking the external HTTP API lets production adapters run unmodified, and the fake's own tests use the production client, so they have to agree.

**Seen in:** agent-graph.

### Mock the Next server's own outbound requests from each e2e test

**Why:** Most data in a Next app is fetched on the server, where `page.route` can't see it. Without a seam there, e2e tests hit real services or rely on fixtures baked into the build. Run the built app in the Playwright worker on a free port, with MSW in the same process, so each test declares the upstream responses it needs, and each worker has its own server.

**Seen in:** next-playwright-mock-requests (mocky-balboa), playwright-hero, artisan-tester, Flaggy, create-nhollas-app, MovieSearchTask.

### Drive server-sent events from the test with a stream it controls

**Why:** A UI that reacts to live events can't be tested by waiting for a server to push them, and a fixed response can't send the next event when the test wants. A test-owned stream it `emit`s into makes the timing explicit.

**Seen in:** local-agents, meridian, pr-review-agents.

### Make test fixtures dispose of themselves with `await using`

**Why:** Cleanup in `afterEach` is easy to forget and sits apart from the setup it undoes, and leftover runs keep working into the next test. `[Symbol.asyncDispose]` ties cleanup to the variable's scope.

**Seen in:** local-agents.

### Name test files by runner

**Why:** If Playwright and Vitest specs share a suffix, each runner picks up the other's files, and lint rules for one fire falsely on the other. `*.e2e.ts` for Playwright, `*.test.ts(x)` for Vitest, each with its own lint plugin.

**Seen in:** next-playwright-mock-requests, playwright-hero, MovieSearchTask.

### Small additions to existing testing rules

- **Fail on unhandled requests even if the code swallows the error** (agent-graph, ts-oxc-template): already what `testing-msw-fail-on-unhandled-requests` does.
- **Log the body diff when a matcher declines** (playwright-hero, artisan-tester): a twist on `testing-msw-match-requests-precisely`.
- **Type test factories from the schema** (`$inferSelect`), so a schema change breaks the factory (fanvue-feedback): a twist on `testing-org-factory-functions`.
- **Delete unused exports instead of testing them** (agent-graph, ts-oxc-template, knip): a twist on "earn every test".

---

## Observability

### Emit one canonical log line per request or unit of work

**Why:** Many small lines per request have to be stitched together by ID before anyone can answer "what happened to this call?". One wide event, built up during the request and written once in `finally`, answers it in a single line, even when the work throws.

**Seen in:** local-agents, auto-vote-craft, ts-oxc-template.

### Name log events `area.event_name` and put the data in fields

**Why:** Free-text messages with interpolated values can't be grepped or counted reliably. A stable dotted name with structured fields makes each event searchable by name and filterable by field.

**Seen in:** milk-and-wine, local-agents, pr-review-agents.

### Put every outbound call in a span that always ends, with attribute names defined once

**Why:** A span not ended on the error path is never exported, so failures, the cases you most need, go missing. Ad-hoc attribute names split one fact across several keys, and unbounded values like run IDs blow up metric cardinality.

**Seen in:** agent-graph, managed-agents-poc, playwright-hero, artisan-tester, Flaggy, MovieSearchTask.

### Order middleware with request logging outermost

**Why:** If logging sits inside auth or panic recovery, rejected and crashed requests never appear in the request log, which is where you look first.

**Seen in:** Jobby (Go).

### Serverless and long-lived traces

- **Flush telemetry before a serverless handler returns**: Lambda freezes the moment the handler returns, so buffered spans are lost and the root span vanishes (managed-agents-poc).
- **Link recurring triggers to their origin trace instead of parenting them**: otherwise one trace grows hours wide (managed-agents-poc).

---

## Agents and LLM apps

### Return tool failures to the agent as results; never throw out of a tool

**Why:** An exception from a tool either crashes the run or reaches the model as an opaque SDK error, so the agent can't correct itself. Malformed input is the agent expressing itself badly, not an outage. Every way a call can go wrong should come back through the same channel as success.

**Seen in:** code-mode-database, managed-agents-poc, agentic-regulated-framework.

### Tell the agent how to recover, not just what went wrong

**Why:** A free-text error makes the agent guess at a recovery, and different models guess differently. When a call is valid in shape but not allowed now, the agent needs the valid options, or it retries the same call. Keep the actionable part where truncation won't cut it.

**Seen in:** managed-agents-poc, agentic-regulated-framework, code-mode-database, meridian (CLI errors name the fixing command).

### Enforce agent rules in the platform, not the prompt

**Why:** A prompt is not a control. A confused or prompt-injected agent can ignore it, and a checker policing a prompt rule fired on correct answers and missed the real failure. Making the rule a property of the setup removes the failure instead of detecting it.

**Seen in:** code-mode-database, managed-agents-poc, agentic-regulated-framework, milk-and-wine (hook guards keep checking agents independent).

### Generate agent-facing descriptions from the code that enforces them

**Why:** A tool schema or description written by hand drifts from what the code accepts. The model then writes against a map that doesn't match the territory, and its errors look like model failures.

**Seen in:** code-mode-database, managed-agents-poc, agentic-regulated-framework.

### Let the orchestrator own side effects; agents return typed data

**Why:** If the model runs `git push` itself, the app can't validate, audit, retry or roll it back. Agents return schema-shaped output; the orchestrator acts at fixed points. Parse that output with the same zod schema you asked for, and keep retries in your own seam rather than stacking the SDK's.

**Seen in:** local-agents, agent-graph, pr-review-agents.

### Keep credentials out of wherever agent code runs

**Why:** Anything in the agent's sandbox must be assumed readable by the agent, including a prompt-injected one. An inherited `process.env` hands it every token the orchestrator holds. Pass an allow-listed environment and an explicit tool list.

**Seen in:** code-mode-database, managed-agents-poc, local-agents.

### Give each run a disposable workspace, and keep it on failure

**Why:** A shared checkout carries state into the next run, and deleting the workspace on failure throws away the only evidence.

**Seen in:** local-agents. pr-review-agents always deletes.

### Serialise agent turns per session

**Why:** A background turn can start while the user's turn is still streaming, and two turns writing to the same history make the model reject it. One queue per session makes the second wait.

**Seen in:** meridian.

### Fix the surface, not the model, when the agent keeps making the same mistake

**Why:** With an ORM typing `sum()` as `string | null`, 81 of 110 failures were that one error, and the model "fixed" it by weakening its types. Prompt advice wasn't learnt. Most of what looked like the model fighting the sandbox was it routing around a missing capability.

**Seen in:** code-mode-database.

### Measure agent changes as ablation arms against a baseline

**Why:** Without the same questions run with the feature on and off, you can't tell what the feature buys, or for which models. A grader tuned on observed outputs drifts generous, so a delta can be a scoring artefact.

**Seen in:** code-mode-database, agentic-regulated-framework.

### Separate the agent's verdict from platform errors

**Why:** "The agent concluded this can't be done" goes to a reviewer; "the platform crashed" goes to an operator. One `failed` status makes alerts noisy and agent metrics meaningless.

**Seen in:** managed-agents-poc.

### Build CLIs for agents

**Why:** A CLI's main caller is often an agent. Tables waste its context and are fragile to parse, and "invalid" leaves it guessing. JSON when stdout isn't a TTY, errors on stderr, fixed exit codes, and messages that name the fix.

**Seen in:** meridian.

### Smaller agent patterns

- **Write prompts as role, constraints and tagged context, not steps** (local-agents, meridian, pr-review-agents).
- **Iterate on free local stand-ins; spend on paid APIs only when asked** (product-vision-videos, agent-graph).
- **Update a bot's PR comment in place with a hidden marker** (pr-review-agents).
- **Have AI-written code audited against primary sources, and record what was rejected** (Jobby Go port: the audit found real bugs).

---

## Tooling

### Use the strictest TypeScript and lint settings, with warnings as errors

**Why:** Plain `strict` still types `arr[i]` as present, lets an optional field take an explicit `undefined`, and reads an index signature as a known key. Each is a runtime `undefined` the compiler could have caught. Escape hatches (`any`, `as`, `!`, floating promises) and warnings that never fail the build pile up and stop being read.

**How:** `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `erasableSyntaxOnly`; type-aware lint; deny warnings.

**Seen in:** nearly every repo since 2024; strictest in milk-and-wine, agent-graph, local-agents, code-mode-database.

### Gate everything behind one `check` script, run by hooks, CI and agents

**Why:** When lint, format, dead-code and tests are separate commands, people and agents run some and CI catches the rest a round trip later. One script makes "done" mean the same thing everywhere. Fast checks on commit, the full suite on push.

**Seen in:** milk-and-wine, agent-graph, local-agents, meridian, managed-agents-poc, code-mode-database, ts-oxc-template, fanvue-feedback. Older repos called it `validate`.

### Enforce house conventions with lint rules whose messages say why

**Why:** A convention that lives only in a document drifts as soon as someone, or an agent, hasn't read it. A lint rule catches it at commit, and a message with the reason teaches the convention instead of just blocking.

**Seen in:** milk-and-wine, agent-graph.

### Generate derived files from code and fail CI when the committed copy drifts

**Why:** A committed OpenAPI file, diagram or timeline that's edited by hand, or regenerated only sometimes, silently stops matching the code. A `--check` mode in `check` makes drift a failing build.

**Seen in:** ts-oxc-template, product-vision-videos, managed-agents-poc (diagrams), local-agents.

### Make the failing command print the fix

**Why:** A troubleshooting page is found only after someone has lost time, and it goes stale. If a script or error can detect the condition, it should say what to do at the moment it's needed.

**Seen in:** agent-graph, ts-oxc-template, meridian.

### Smaller tooling patterns

- **Pin exact dependency versions** (agent-graph, milk-and-wine, ts-oxc-template).
- **Biome or oxlint/oxfmt plus knip** (milk-and-wine, agent-graph, local-agents, meridian, fanvue-feedback).
- **Conventional commits with package scopes** (meridian, local-agents, agent-graph).
- **Format agent edits with a Claude Code hook** (ts-oxc-template).
- **Commit editor settings and LF line endings** (older Next repos).
- **Migrate a UI dependency side by side under npm aliases, with visual snapshots** (shadcn-ui-calendar-v9).

---

## Naming, docs and process

### Name files for what they hold; ban `utils`, `helpers`, `common`, `types`

**Why:** A file called `utils.ts` can't be told apart in an import, a search or an editor tab, and it attracts unrelated code. A name for what it holds says where something lives before you open it.

**Seen in:** milk-and-wine (lint-enforced).

### Order a file public-first and name it after its main export

**Why:** A reader wants the module's shape before its details. With the interface below a page of helpers, they scroll past internals to find what it offers.

**Seen in:** milk-and-wine, agent-graph, local-agents, auto-vote-craft, ts-oxc-template.

### Keep a glossary of contested terms, with words to avoid

**Why:** A person and an agent can use one word for different things ("session" for a conversation and for one request in it), and the mismatch becomes bugs in specs and names. A short glossary of only those words, each with synonyms to avoid, settles them. Agents don't edit it.

**Seen in:** milk-and-wine, agent-graph, ts-oxc-template.

### Record hard-to-reverse decisions in short ADRs that name what was rejected

**Why:** A decision without its rejected options gets reopened by the next person who thinks of the alternative, and one edited in place loses why the system is the way it is. Short numbered records, superseded by link and cited by number in code, keep the reasoning findable.

**Seen in:** milk-and-wine, agent-graph, local-agents, managed-agents-poc, auto-vote-craft, fanvue-feedback (as numbered questions), Jobby (README lists deliberate differences).

### Write behaviour specs as Given/When/Then scenarios with IDs, and start test titles with the ID

**Why:** Agents made code cheap; agreeing what to build and trusting what was built is the expensive part. A table of scenarios, each with a reason, keeps people and agents agreed, and a test titled `"B2: …"` shows which promise it keeps and which are still unbuilt.

**Seen in:** milk-and-wine.

### Keep AGENTS.md a short "before you…" index

**Why:** A long instructions file gets skimmed and goes stale. Agents copy the first pattern they see and stop once the code compiles. "Before writing code, read X" and "before calling it done, run `check`" target exactly those failures. Point agents at the installed library source or docs, not their training data.

**Seen in:** milk-and-wine, local-agents, meridian, fanvue-feedback, auto-vote-craft, managed-agents-poc, code-mode-database.

### Write down the parts of an external API you rely on

**Why:** Handlers and clients both encode assumptions about someone else's API. Without a note of which parts you rely on, nobody can tell whether a mock reflects the real contract or something a test invented.

**Seen in:** milk-and-wine, Jobby (statuses per endpoint listed beside the handler and in the README).

### Smaller docs patterns

- **Delete how-we-build docs on merge; keep what-the-system-does docs current in the same change** (agent-graph, managed-agents-poc).
- **Open a spike's README with the problem, the goal and the answer** (artisan-tester, query-batching-spike, step-guard-playground).
- **Keep diagram sources and rendered output in sync with a hook** (managed-agents-poc, local-agents).

---

## React, Next and UI

### Pass server actions into client components rather than importing them

**Why:** A client component that imports a server action can't be rendered in a browser test without the database and Next runtime, so the test has to mock the module. Passing the action in from the server page lets tests pass a function that returns whatever state they need.

**Seen in:** fanvue-feedback.

### Return field errors and submitted values from form actions; key the form on a submission count

**Why:** With uncontrolled inputs, a failed submit would clear what the user typed and a successful one would leave it in place. Echo the values back on error, and bump a counter in the form's `key` to reset it on success.

**Seen in:** fanvue-feedback.

### Tag cached reads by entity and ID, and invalidate exactly those tags

**Why:** Invalidating whole paths after a write throws away cache that's still valid and makes pages slow again.

**Seen in:** fanvue-feedback.

### Reset Tailwind's default theme so only design tokens exist

**Why:** With the defaults present, `p-3` or `bg-blue-500` compiles fine and off-system values creep in unnoticed. Resetting each namespace means an off-system class produces no style.

**Seen in:** design-system-playground.

### Smaller UI patterns

- **Lay out compound form fields from the container using `data-slot`** (design-system-playground).
- **Generate CMS types from the schema** (dreamdance; moved to this from DanceInfinity's hand-written types).
- **Put Server Action types in a sibling `*.types.ts`**, since a `"use server"` file can only export async functions (artisan-tester, step-guard-playground).
- **Validate dynamic route params with a type guard and `notFound()`** (ssr-fast-navigation).
- **Enforce journey step order on the server with a signed cookie** (step-guard-playground; use a real HMAC).
- **One query-options factory per query, passed into generic hooks** (query-batching-spike).

---

## Moved away from

Older patterns the newer repos have dropped. Listed so they aren't proposed again by accident.

- **Feature folders exposed only through `index.ts`, lint-enforced** (MovieSearchTask, Flaggy, merge-lens). Newer UI repos import deep paths; agent-graph enforces a module graph instead.
- **Generic `Result` type for every call, with transport failures as values** (ts-oxc-template). agent-graph names a union per operation and throws for infrastructure.
- **A `__mocks__/env.ts` test double** (MovieSearchTask). Replaced by passing config in.
- **Fake timers and `vi.mock` of framework modules** (Flaggy, pr-review-agents, older Jobby UI).
- **MSW `onUnhandledRequest: "bypass"` or `"warn"`, and global default handlers** (older Next templates).
