import { expect } from "vitest";
import type { LocatorSelectors } from "vitest/browser";

export type ItemsPageObject = ReturnType<typeof itemsPageObject>;

export function itemsPageObject(screen: LocatorSelectors) {
  const self = {
    getItemsRegion: () => screen.getByRole("region", { name: "Items" }),
    getItemList: () => self.getItemsRegion().getByRole("list"),
    getItem: (name: string) => self.getItemList().getByRole("listitem").filter({ hasText: name }),
    getAddForm: () => screen.getByRole("form", { name: "Add item" }),
    getNameInput: () => self.getAddForm().getByRole("textbox", { name: "Item name" }),
    getAddButton: () => self.getAddForm().getByRole("button", { name: "Add" }),

    expectItems: async (...names: string[]) => {
      await expect
        .poll(() => self.getItemList().getByRole("listitem").elements().map((el) => el.textContent))
        .toEqual(names);
    },
    expectItemCount: async (text: string) => {
      await expect.element(self.getItemsRegion().getByText(text)).toBeVisible();
    },
    expectLoadError: async () => {
      await expect.element(self.getItemsRegion().getByRole("alert")).toHaveTextContent("Couldn't load your items.");
    },

    addItem: async (name: string) => {
      await self.getNameInput().fill(name);
      await self.getAddButton().click();
    },
  };
  return self;
}
