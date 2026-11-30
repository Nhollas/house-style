import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, test } from "vitest";
import { render } from "vitest-browser-react";
import { worker } from "../../tests/support/msw";
import { Items } from "./items";
import { addItemHandler, buildItem, itemsFailureHandler, itemsHandler } from "./items.handlers";
import { itemsPageObject } from "./items.page";

// A fresh client per render, with retries off so a failed request shows its
// error state at once.
function TestProviders({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe("Items - viewing the list", () => {
  test("shows the items on the list", async () => {
    worker.use(itemsHandler([buildItem({ name: "Test Milk" }), buildItem({ name: "Test Bread" })]));

    const items = itemsPageObject(await render(<Items />, { wrapper: TestProviders }));

    await items.expectItems("Test Milk", "Test Bread");
    await items.expectItemCount("2 items");
  });

  test("says there are no items when the list is empty", async () => {
    worker.use(itemsHandler([]));

    const items = itemsPageObject(await render(<Items />, { wrapper: TestProviders }));

    await items.expectItemCount("No items");
  });

  test("shows an error when the list can't be loaded", async () => {
    worker.use(itemsFailureHandler(503));

    const items = itemsPageObject(await render(<Items />, { wrapper: TestProviders }));

    await items.expectLoadError();
  });
});

describe("Items - adding an item", () => {
  test("adds the item and shows it on the list", async () => {
    worker.use(itemsHandler([]));
    const items = itemsPageObject(await render(<Items />, { wrapper: TestProviders }));
    await items.expectItemCount("No items");

    const milk = buildItem({ name: "Test Milk" });
    worker.use(addItemHandler(milk), itemsHandler([milk]));
    await items.addItem("Test Milk");

    await items.expectItems("Test Milk");
  });
});
