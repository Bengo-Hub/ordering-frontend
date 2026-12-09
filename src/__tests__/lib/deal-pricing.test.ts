import { describe, expect, it } from "vitest";

import type { Deal, DealRule } from "@/lib/api/promo-deals";
import { dealPricing, dealForItem, percentOff } from "@/lib/deal-pricing";
import type { MenuItem } from "@/types/catalog";

const rule = (r: Partial<DealRule>): DealRule => ({
  scopeType: "item",
  scopeIds: ["SKU1"],
  discountType: "percentage",
  discountValue: 10,
  maxDiscount: 0,
  ...r,
});

describe("percentOff", () => {
  it("rounds the saving to a whole percent", () => {
    expect(percentOff(1000, 800)).toBe(20);
    expect(percentOff(300, 200)).toBe(33);
  });
  it("is undefined when there is no saving or no price", () => {
    expect(percentOff(1000, 1000)).toBeUndefined();
    expect(percentOff(1000, 1200)).toBeUndefined();
    expect(percentOff(0, 0)).toBeUndefined();
  });
  it("never shows 0% for a tiny saving", () => {
    expect(percentOff(1000, 999)).toBeUndefined();
  });
});

describe("dealPricing", () => {
  it("applies a percentage rule", () => {
    expect(dealPricing(1000, rule({ discountValue: 20 }))).toEqual({
      price: 800,
      originalPrice: 1000,
      discountPercent: 20,
    });
  });
  it("caps a percentage rule at its maximum discount and reports the real percent", () => {
    expect(dealPricing(1000, rule({ discountValue: 50, maxDiscount: 100 }))).toEqual({
      price: 900,
      originalPrice: 1000,
      discountPercent: 10,
    });
  });
  it("turns a fixed amount off into a percent badge", () => {
    expect(dealPricing(1000, rule({ discountType: "fixed_amount", discountValue: 150 }))).toEqual({
      price: 850,
      originalPrice: 1000,
      discountPercent: 15,
    });
  });
  it("handles a fixed deal price", () => {
    expect(dealPricing(1000, rule({ discountType: "fixed_price", discountValue: 700 }))).toEqual({
      price: 700,
      originalPrice: 1000,
      discountPercent: 30,
    });
  });
  it("leaves the price alone with no rule, bogo, or a fixed price above the list price", () => {
    expect(dealPricing(1000, null)).toEqual({ price: 1000 });
    expect(dealPricing(1000, rule({ discountType: "bogo" }))).toEqual({ price: 1000 });
    expect(dealPricing(1000, rule({ discountType: "fixed_price", discountValue: 1500 }))).toEqual({
      price: 1000,
    });
  });
});

describe("dealForItem", () => {
  const item = {
    id: "SKU1",
    name: "Kettle",
    category: "Kitchen",
    categoryId: "cat-1",
  } as MenuItem;
  const deal = (r: Partial<DealRule>): Deal => ({
    id: "d",
    name: "Deal",
    startAt: "",
    endAt: null,
    isFlashSale: false,
    rule: rule(r),
  });

  it("finds an item deal by SKU and a category deal by name", () => {
    expect(dealForItem(item, [deal({ scopeIds: ["sku1"] })])?.id).toBe("d");
    expect(dealForItem(item, [deal({ scopeType: "category", scopeIds: ["kitchen"] })])?.id).toBe(
      "d",
    );
  });
  it("returns undefined without a match or without deals", () => {
    expect(dealForItem(item, [deal({ scopeIds: ["OTHER"] })])).toBeUndefined();
    expect(dealForItem(item, undefined)).toBeUndefined();
  });
});
