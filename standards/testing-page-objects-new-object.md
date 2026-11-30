---
title: Return a New Page Object, Don't Extend the Shared Page
tags: testing, page-objects
---

## Return a New Page Object, Don't Extend the Shared Page

**Why:** Vitest's `page` from `vitest/browser` is one object shared by every test in the file. `Object.assign(page, self)` mutates it, so domain methods from one page object stay attached for later tests and can overwrite another page object's methods of the same name. That is an order-dependent failure waiting to happen.

**How:** A page object is a function that takes something to locate from (the `render` result, or `page`) and returns a new object of domain locators and actions. Tests that need a one-off query use the render result or `page` directly; that doesn't need the page object to carry them.

**Incorrect (mutates the shared page):**

```typescript
import type { BrowserPage } from "vitest/browser";

export function searchPageObject(page: BrowserPage) {
  const self = {
    getSearchInput: () => page.getByRole("searchbox", { name: "Search" }),
  };
  return Object.assign(page, self);
}
```

**Correct (returns a new object):**

```typescript
import type { LocatorSelectors } from "vitest/browser";

export type SearchPageObject = ReturnType<typeof searchPageObject>;

export function searchPageObject(screen: LocatorSelectors) {
  const self = {
    getSearchInput: () => screen.getByRole("searchbox", { name: "Search" }),
    search: async (query: string) => {
      await self.getSearchInput().fill(query);
      await self.getSearchInput().press("Enter");
    },
  };
  return self;
}
```
