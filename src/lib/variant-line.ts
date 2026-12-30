/**
 * The cart fields for a product with (or without) a chosen variant, shared by the product page
 * and the quick add-to-cart modal so both build the same line:
 * - `id` is a client cart key, different for each variant and each set of choices, so a chicken
 *   ordered wet fry and one ordered dry fry stay two lines; checkout sends `inventorySku`, which
 *   for a variant is the variant's own SKU, and ordering-backend resolves it;
 * - the name reads "T-shirt, Red / M" (the variant's own name when it already says so);
 * - `metadata` carries the variant keys the backend re-stamps server side anyway.
 */

import { orderChoices, type CartChoiceGroup } from "@/lib/menu-choices";
import { formatAttributes, type OrderLineView } from "@/lib/order-line";
import type { CatalogVariant } from "@/types/catalog";

export interface VariantCartFields {
  id: string;
  name: string;
  inventorySku?: string;
  metadata: Record<string, unknown>;
}

export function variantCartFields(
  item: { id: string; name: string },
  variant: CatalogVariant | null | undefined,
  choices: CartChoiceGroup[] = [],
): VariantCartFields {
  const chosen = choices
    .flatMap((g) => g.options.map((o) => o.id))
    .sort()
    .join("+");
  const key = (id: string) => (chosen ? `${id}::${chosen}` : id);
  if (!variant)
    return {
      id: key(item.id),
      name: item.name,
      ...(chosen ? { inventorySku: item.id } : {}),
      metadata: {},
    };
  const label = formatAttributes(variant.attributes) || variant.name;
  const name =
    variant.name && variant.name.toLowerCase().startsWith(item.name.toLowerCase())
      ? variant.name
      : `${item.name}, ${label}`;
  const metadata: Record<string, unknown> = {
    variant_id: variant.id,
    variant_sku: variant.sku,
    variant_name: variant.name,
  };
  if (Object.keys(variant.attributes ?? {}).length > 0)
    metadata.variant_attributes = variant.attributes;
  return { id: key(`${item.id}::${variant.id}`), name, inventorySku: variant.sku, metadata };
}

/** What goes into the cart when a customer orders a line again, with the same choices. */
export function reorderCartLine(line: OrderLineView) {
  const choices = orderChoices(line.metadata);
  const fields = variantCartFields({ id: line.menuItemId, name: line.name }, null, choices);
  return {
    id: fields.id,
    name: line.name,
    price: line.unitPrice,
    quantity: line.quantity,
    ...(fields.inventorySku ? { inventorySku: fields.inventorySku } : {}),
    ...(choices.length > 0 ? { modifiers: choices } : {}),
  };
}
