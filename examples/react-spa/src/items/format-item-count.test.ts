import { describe, expect, test } from "vitest";
import { formatItemCount } from "./format-item-count";

describe("formatItemCount", () => {
  test("says there are no items when the list is empty", () => {
    expect(formatItemCount(0)).toBe("No items");
  });

  test("uses the singular for one item", () => {
    expect(formatItemCount(1)).toBe("1 item");
  });

  test("uses the plural for more than one item", () => {
    expect(formatItemCount(3)).toBe("3 items");
  });
});
