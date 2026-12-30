import { describe, expect, it } from "vitest";

import type { Order } from "@/lib/api/orders";
import { lastOrderChange, orderRefundText } from "@/lib/order-change";

const order = (metadata: Record<string, unknown>) =>
  ({ currency: "KES", metadata }) as unknown as Order;

const change = (settlement: Record<string, unknown>) => ({
  removed: [{ name: "Beef burger", quantity: 1 }],
  added: [{ name: "Chicken wrap", quantity: 2 }],
  settlement,
});

describe("last change of an order", () => {
  it("is null for an order that never changed", () => {
    expect(lastOrderChange(order({}))).toBeNull();
    expect(lastOrderChange(order({ item_changes: [] }))).toBeNull();
  });

  it("lists the items of the newest change", () => {
    const view = lastOrderChange(
      order({
        item_changes: [{ removed: [{ name: "Old", quantity: 1 }] }, change({ kind: "none" })],
      }),
    );
    expect(view).toEqual({ removed: "1 x Beef burger", added: "2 x Chicken wrap", money: "" });
  });

  it("says refunded only once the money is back", () => {
    const money = (status: string) =>
      lastOrderChange(order({ item_changes: [change({ kind: "refund", amount: 1250, status })] }))
        ?.money;
    expect(money("refunded")).toBe("KES 1,250 was refunded to you.");
    expect(money("processing")).toBe("Your refund of KES 1,250 is on its way.");
    for (const open of ["requested", "awaiting_payout", "failed", "manual_required"]) {
      expect(money(open)).toBe("You get KES 1,250 back. The outlet is arranging it.");
    }
  });

  it("covers store credit and a paid difference", () => {
    const money = (settlement: Record<string, unknown>) =>
      lastOrderChange(order({ item_changes: [change(settlement)] }))?.money;
    expect(money({ kind: "store_credit", amount: 300, status: "refunded" })).toBe(
      "KES 300 was added to your store credit.",
    );
    expect(money({ kind: "store_credit", amount: 300, status: "failed" })).toMatch(/arranging/);
    expect(money({ kind: "collect", amount: 200, status: "paid" })).toBe(
      "You paid the difference of KES 200.",
    );
    expect(money({ kind: "collect", amount: 200, status: "awaiting_payment" })).toBe("");
  });
});

describe("refund of a cancelled order", () => {
  it("adds up what each payment gives back", () => {
    expect(
      orderRefundText(
        order({
          refund_status: "awaiting_payout",
          refund_parts: [{ amount: 1000 }, { amount: 50 }],
        }),
      ),
    ).toBe("You get KES 1,050 back. The outlet is arranging it.");
  });

  it("is empty without a refund", () => {
    expect(orderRefundText(order({}))).toBe("");
    expect(orderRefundText(order({ refund_status: "manual_required", refund_parts: [] }))).toBe("");
  });
});
