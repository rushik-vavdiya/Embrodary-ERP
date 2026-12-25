import { describe, expect, it } from "vitest";
import { get, put, serialize } from "../src/components/ui/Form.jsx";

describe("form values", () => {
  it("reads and writes nested keys without changing the original", () => {
    const row = { billing: { rate: 1 } }, next = put(row, "billing.rate", 2);
    expect(get(next, "billing.rate")).toBe(2);
    expect(row.billing.rate).toBe(1);
  });
  it("sends only the listed fields, with nesting kept", () => {
    const out = serialize([{ key: "name" }, { key: "billing.rate", type: "money" }], { name: "A", billing: { rate: 250 }, extra: 1 }, {});
    expect(out).toEqual({ name: "A", billing: { rate: 250 } });
  });
});
