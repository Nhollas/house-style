import { http, HttpResponse } from "msw";
import { withJsonBody } from "../../tests/support/request-matchers";
import type { Item } from "./items-api";

let nextId = 1;

/** An item with obviously synthetic defaults; override only what the test cares about. */
export function buildItem(overrides: Partial<Item> = {}): Item {
  return { id: `item-${nextId++}`, name: "Test Item", ...overrides };
}

/** GET /api/items answers with `items`. */
export function itemsHandler(items: Item[]) {
  return http.get("/api/items", () => HttpResponse.json(items));
}

/** GET /api/items fails with `status`. */
export function itemsFailureHandler(status = 500) {
  return http.get("/api/items", () => new HttpResponse(null, { status }));
}

/** POST /api/items answers 201 with `item`, but only when the body names it. */
export function addItemHandler(item: Item) {
  return http.post(
    "/api/items",
    withJsonBody({ name: item.name }, () => HttpResponse.json(item, { status: 201 })),
  );
}
