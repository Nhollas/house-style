---
title: Render Inline in Each Test
tags: testing, rendering, readability
---

## Render Inline in Each Test

**Why:** A test should read top to bottom: the requests it expects, what it renders, what the user does, what they see. Tucking rendering into a `mount()` helper or a `test.extend` fixture hides the providers and the component behind an abstraction you have to go and read, and fixtures that render for you make it easy to render before the handlers are registered.

**How:** In each test, register handlers first, then call `render` with the component and its providers, and pass the result to the page object. Providers that must be fresh per test (a `QueryClient` with retries off, for example) are built in the test file, where the reader can see them. A small `TestProviders` wrapper component in the test file is fine; a helper that also renders is not.

**Incorrect (rendering hidden in a fixture):**

```typescript
export const test = base.extend("myPage", async () => ({
  async mount() {
    await render(<MyComponent />);
    return myPageObject(page);
  },
}));

test("displays items after loading", async ({ myPage }) => {
  worker.use(itemsHandler([buildItem()]));
  const page = await myPage.mount();
  await page.expectItemsVisible();
});
```

**Correct (render inline, after the handlers):**

```typescript
test("displays items after loading", async () => {
  worker.use(itemsHandler([buildItem({ name: "Milk" })]));

  const items = itemsPageObject(
    await render(<Items />, { wrapper: TestProviders }),
  );

  await items.expectItems("Milk");
});
```
