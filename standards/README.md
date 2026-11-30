# Standards

How I build software, one rule per file. Filenames start with their section's prefix. New rules follow [`_template.md`](_template.md).

---

## Testing (`testing-`)

The principles every testing rule serves. The tools and patterns in the rules are how we apply them; the principles come first.

**Use synthetic data, not real data.** Tests must be repeatable, deterministic and free from privacy concerns. Never seed tests with production data or personal data. Build purpose-made data with factory functions, and make every value [obviously synthetic](testing-org-obviously-synthetic-data.md) so no one has to wonder whether it's real.

**Mock outside, test outside.** Mock external dependencies at the outermost boundary of the system, and assert on behaviour as close to the consumer as you can. Intercept at the network, not by patching internal wrappers; assert on what the consumer sees, not on internal state. Tests then verify real behaviour without coupling to implementation details.

**Don't test what the type system guarantees.** If TypeScript already enforces it (required fields, correct types, exhaustive switches), a test for it is noise. Spend test effort on runtime behaviour that types can't catch.

**Earn every test.** Before writing a test, ask what runtime behaviour it checks that the types or the language don't already guarantee. If the answer is nothing, skip it. Trust `Array.push`, `Map.set`, `JSON.parse` and the rest of the language.

### Frontend testing

These rules assume Vitest browser mode (Playwright, headless Chromium), MSW for the network, and `vitest-browser-react` to render React.

**Setup** (`testing-setup-`): correct packages, config and infrastructure before writing any tests.

- [Set Up Test Infrastructure](testing-setup-infrastructure.md)
- [Separate Unit and Browser Projects in Vitest Config](testing-setup-dual-projects.md)

**Network** (`testing-msw-`): mock at the network; every request a test makes is one it declared.

- [Fail the Test on Any Request No Handler Answers](testing-msw-fail-on-unhandled-requests.md)
- [Share Handler Factories, Not Default Handlers](testing-msw-share-handler-factories.md)
- [Match Requests on What Was Sent, Not Just Where](testing-msw-match-requests-precisely.md)
- [Reset Handlers Between Tests](testing-msw-reset-handlers-between-tests.md)

**Finding elements** (`testing-locators-`): find elements by role within UI regions, the way a user does.

- [Locate Elements by Role Within UI Regions](testing-locators-use-roles.md)
- [Only Use data-testid for Non-Visible State](testing-locators-data-testid-exception.md)

**Page objects** (`testing-page-objects-`): centralise element knowledge, expose behaviour.

- [Return a New Page Object, Don't Extend the Shared Page](testing-page-objects-new-object.md)
- [Consistent Method Naming Convention](testing-page-objects-method-naming.md)
- [Build Scoped Locators in Page Objects](testing-page-objects-scoped-locators.md)

**Organisation** (`testing-org-`): tests as living documentation.

- [Render Inline in Each Test](testing-org-render-inline.md)
- [Name Tests by Observable Behavior](testing-org-behavior-names.md)
- [Use Factory Functions with Overridable Defaults](testing-org-factory-functions.md)
- [Make Test Data Obviously Synthetic](testing-org-obviously-synthetic-data.md)
- [Colocate Tests with Source](testing-org-colocate-tests.md)

## Environment (`env-`)

Declare the environment once and validate it at startup. A bad variable should stop the service before it serves, with an error that names it, not surface later as a confusing failure far from the cause.

- [Validate the Environment at Startup](env-validate-at-startup/README.md)
