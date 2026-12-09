import { beforeEach, describe, expect, it } from "vitest";

import { COMPARE_LIMIT, toggleCompare, useCompareStore, type CompareItem } from "@/store/compare";

const item = (id: string): CompareItem => ({ id, name: `Item ${id}`, price: 100 });

describe("toggleCompare", () => {
  it("adds an item that is not in the list", () => {
    expect(toggleCompare([], item("a"))).toEqual({ list: [item("a")], result: "added" });
  });
  it("removes an item already in the list", () => {
    expect(toggleCompare([item("a"), item("b")], item("a"))).toEqual({
      list: [item("b")],
      result: "removed",
    });
  });
  it("refuses a fifth item and keeps the list", () => {
    const full = ["a", "b", "c", "d"].map(item);
    expect(COMPARE_LIMIT).toBe(4);
    expect(toggleCompare(full, item("e"))).toEqual({ list: full, result: "full" });
  });
});

describe("useCompareStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useCompareStore.setState({ byTenant: {} });
  });

  it("keeps a separate list per tenant and persists it", () => {
    const s = useCompareStore.getState();
    expect(s.toggle("shop-a", item("1"))).toBe("added");
    s.toggle("shop-b", item("2"));
    const st = useCompareStore.getState();
    expect(st.byTenant["shop-a"]!.map((i) => i.id)).toEqual(["1"]);
    expect(st.byTenant["shop-b"]!.map((i) => i.id)).toEqual(["2"]);
    expect(localStorage.getItem("ordering-compare")).toContain('"1"');
  });

  it("removes and clears", () => {
    const s = useCompareStore.getState();
    s.toggle("shop", item("1"));
    s.toggle("shop", item("2"));
    s.remove("shop", "1");
    expect(useCompareStore.getState().byTenant.shop!.map((i) => i.id)).toEqual(["2"]);
    s.clear("shop");
    expect(useCompareStore.getState().byTenant.shop).toBeUndefined();
  });
});
