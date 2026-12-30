/**
 * What a customer chooses on a dish, in one place: how the groups are laid out on the dish page,
 * what goes into the cart line, and how the choices read back in the cart and on the order.
 *
 * Every group has a kind (preparation, accompaniment, choice, extra, removal) that inventory-api
 * keeps, and words to print in front of the chosen options. The chosen options are written one
 * line per kind, the same way the kitchen docket prints them:
 *
 *   Wet fry
 *   With: Chips, Kachumbari
 *   Extra: Cheese (+KES 50)
 *   No: Onions
 */

import type { ModifierGroup } from "@/types/catalog";

export interface CartChoiceGroup {
  groupId: string;
  groupName: string;
  kind?: string;
  lineLabel?: string;
  options: { id: string; name: string; price: number }[];
}

export interface ChosenOption {
  name: string;
  kind?: string;
  lineLabel?: string;
  price?: number;
}

/** Shown and printed in this order. Matches inventory-api's kinds. */
const KIND_ORDER = ["preparation", "accompaniment", "choice", "extra", "removal"];

/** Words an option name may already start with, so "No onions" under No reads "No: Onions". */
const SPOKEN_PREFIX: Record<string, string[]> = {
  accompaniment: ["with"],
  extra: ["extra", "add"],
  removal: ["no", "without"],
};

const position = (kind: string) =>
  KIND_ORDER.includes(kind) ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length;

function withoutPrefix(name: string, prefixes: string[]): string {
  for (const p of prefixes) {
    if (!name.toLowerCase().startsWith(`${p.toLowerCase()} `)) continue;
    const rest = name.slice(p.length).trim();
    return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : name;
  }
  return name;
}

/**
 * The chosen options as lines of text, one per kind. Options of older orders have no kind; they
 * share one line at the end. `priceText` writes the price of an option that costs extra.
 */
export function choiceLines(
  options: ChosenOption[],
  priceText: (amount: number) => string,
): string[] {
  const rows: { kind: string; label: string; names: string[] }[] = [];
  for (const o of options) {
    const kind = o.kind ?? "";
    const label = kind ? (o.lineLabel ?? "") : "";
    const name = label ? withoutPrefix(o.name, [label, ...(SPOKEN_PREFIX[kind] ?? [])]) : o.name;
    let row = rows.find((r) => r.kind === kind && r.label === label);
    if (!row) {
      row = { kind, label, names: [] };
      rows.push(row);
    }
    row.names.push(o.price && o.price > 0 ? `${name} (+${priceText(o.price)})` : name);
  }
  return rows
    .sort((a, b) => position(a.kind) - position(b.kind))
    .map((r) => (r.label ? `${r.label}: ${r.names.join(", ")}` : r.names.join(", ")));
}

/** The lines shown under a dish in the cart and at checkout. */
export function cartChoiceLines(
  groups: CartChoiceGroup[] | undefined,
  priceText: (amount: number) => string,
): string[] {
  return choiceLines(
    (groups ?? []).flatMap((g) =>
      g.options.map((o) => ({
        name: o.name,
        price: o.price,
        ...(g.kind ? { kind: g.kind } : {}),
        ...(g.lineLabel ? { lineLabel: g.lineLabel } : {}),
      })),
    ),
    priceText,
  );
}

/** What is chosen when a dish opens: the defaults, never more than the group allows. */
export function defaultSelections(groups: ModifierGroup[] | undefined): Record<string, string[]> {
  const selections: Record<string, string[]> = {};
  for (const group of groups ?? []) {
    const ids = group.options.filter((o) => o.isDefault).map((o) => o.id);
    if (ids.length > 0) selections[group.id] = ids.slice(0, group.maxSelections || ids.length);
  }
  return selections;
}

/** The chosen options as they are kept on the cart line. */
export function cartChoices(
  groups: ModifierGroup[] | undefined,
  selections: Record<string, string[]>,
): CartChoiceGroup[] {
  const out: CartChoiceGroup[] = [];
  for (const group of groups ?? []) {
    const selected = selections[group.id] ?? [];
    const options = group.options
      .filter((o) => selected.includes(o.id))
      .map((o) => ({ id: o.id, name: o.name, price: o.priceAdjustment }));
    if (options.length === 0) continue;
    out.push({
      groupId: group.id,
      groupName: group.name,
      ...(group.kind ? { kind: group.kind } : {}),
      ...(group.lineLabel ? { lineLabel: group.lineLabel } : {}),
      options,
    });
  }
  return out;
}

/** Groups under one heading per kind, in the order they arrive (cooking style first). */
export function groupsByKind(
  groups: ModifierGroup[],
): { kind: string; label: string; groups: ModifierGroup[] }[] {
  const sections: { kind: string; label: string; groups: ModifierGroup[] }[] = [];
  for (const group of groups) {
    const kind = group.kind ?? "";
    let section = sections.find((s) => s.kind === kind);
    if (!section) {
      section = { kind, label: group.kindLabel ?? "", groups: [] };
      sections.push(section);
    }
    section.groups.push(group);
  }
  return sections;
}

type Raw = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** The choices kept in an order line's metadata, in the shape the cart uses. */
export function orderChoices(metadata: Raw | undefined): CartChoiceGroup[] {
  const mods = metadata?.modifiers;
  if (!Array.isArray(mods)) return [];
  const out: CartChoiceGroup[] = [];
  for (const m of mods) {
    const mod = (m ?? {}) as Raw;
    const name = str(mod.option_name) || str(mod.optionName);
    if (!name) continue;
    const groupId = str(mod.group_id) || str(mod.groupId);
    let group = out.find((g) => g.groupId === groupId);
    if (!group) {
      const kind = str(mod.kind);
      const lineLabel = str(mod.line_label);
      group = {
        groupId,
        groupName: str(mod.group_name) || str(mod.groupName),
        ...(kind ? { kind } : {}),
        ...(lineLabel ? { lineLabel } : {}),
        options: [],
      };
      out.push(group);
    }
    group.options.push({
      id: str(mod.option_id) || str(mod.optionId),
      name,
      price: num(mod.price_adjustment ?? mod.priceAdjustment),
    });
  }
  return out;
}
