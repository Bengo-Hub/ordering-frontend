import { describe, expect, it } from "vitest";

import {
  cartChoiceLines,
  cartChoices,
  defaultSelections,
  groupsByKind,
  orderChoices,
} from "@/lib/menu-choices";
import { toOrderLineView } from "@/lib/order-line";
import { reorderCartLine, variantCartFields } from "@/lib/variant-line";
import type { ModifierGroup } from "@/types/catalog";

const option = (id: string, name: string, priceAdjustment = 0, isDefault = false) => ({
  id,
  name,
  priceAdjustment,
  isDefault,
});

const cooking: ModifierGroup = {
  id: "g1",
  name: "Cooking style",
  kind: "preparation",
  kindLabel: "Cooking style",
  isRequired: true,
  minSelections: 1,
  maxSelections: 1,
  options: [option("wet", "Wet fry"), option("dry", "Dry fry")],
};
const sides: ModifierGroup = {
  id: "g2",
  name: "Choose your accompaniment",
  kind: "accompaniment",
  kindLabel: "Accompaniment",
  lineLabel: "With",
  isRequired: true,
  minSelections: 1,
  maxSelections: 1,
  options: [option("chips", "Chips", 0, true), option("rice", "Rice", 0, true)],
};
const extras: ModifierGroup = {
  id: "g3",
  name: "Extras",
  kind: "extra",
  kindLabel: "Extra",
  lineLabel: "Extra",
  isRequired: false,
  minSelections: 0,
  maxSelections: 3,
  options: [option("cheese", "Extra cheese", 50)],
};
const dish = [cooking, sides, extras];
const price = (n: number) => `KES ${n}`;

describe("menu-choices", () => {
  it("writes one line per kind, the cooking style first", () => {
    const choices = cartChoices([extras, sides, cooking], {
      g1: ["wet"],
      g2: ["chips"],
      g3: ["cheese"],
    });
    expect(cartChoiceLines(choices, price)).toEqual([
      "Wet fry",
      "With: Chips",
      "Extra: Cheese (+KES 50)",
    ]);
  });

  it("never preselects more than a group allows", () => {
    expect(defaultSelections(dish)).toEqual({ g2: ["chips"] });
  });

  it("puts groups under one heading per kind", () => {
    const { kind, kindLabel, ...rest } = extras;
    const older: ModifierGroup = { ...rest, id: "g4" };
    expect(kind && kindLabel).toBe("Extra");
    expect(groupsByKind([...dish, older]).map((s) => [s.label, s.groups.length])).toEqual([
      ["Cooking style", 1],
      ["Accompaniment", 1],
      ["Extra", 1],
      ["", 1],
    ]);
  });

  it("keeps the same dish with other choices on its own cart line", () => {
    const item = { id: "DISH-1", name: "Chicken" };
    const wet = variantCartFields(item, null, cartChoices(dish, { g1: ["wet"], g2: ["chips"] }));
    const dry = variantCartFields(item, null, cartChoices(dish, { g1: ["dry"], g2: ["chips"] }));
    expect(wet.id).not.toBe(dry.id);
    expect([wet.inventorySku, dry.inventorySku]).toEqual(["DISH-1", "DISH-1"]);
    expect(variantCartFields(item, null, [])).toEqual(variantCartFields(item, null));
  });

  it("reads the choices back from an order and orders them again", () => {
    const metadata = {
      modifiers: [
        {
          group_id: "g2",
          group_name: "Choose your accompaniment",
          kind: "accompaniment",
          line_label: "With",
          option_id: "chips",
          option_name: "Chips",
          price_adjustment: 0,
        },
        {
          group_id: "g1",
          group_name: "Cooking style",
          kind: "preparation",
          option_id: "wet",
          option_name: "Wet fry",
          price_adjustment: 0,
        },
      ],
    };
    const line = toOrderLineView(
      { nameSnapshot: "Chicken", inventorySku: "DISH-1", quantity: 2, unitPrice: 1000, metadata },
      "KES",
    );
    expect(line.modifiers).toEqual(["Wet fry", "With: Chips"]);
    const again = reorderCartLine(line);
    expect(again).toMatchObject({ inventorySku: "DISH-1", quantity: 2, price: 1000 });
    expect(again.modifiers).toEqual(orderChoices(metadata));
    expect(again.id).toBe(
      variantCartFields(
        { id: "DISH-1", name: "Chicken" },
        null,
        cartChoices(dish, { g1: ["wet"], g2: ["chips"] }),
      ).id,
    );
  });
});
