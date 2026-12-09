/**
 * Card pricing for a product with a live deal: the price after the deal, the list price it was,
 * and the whole percent saved, so every card shows the same "-15%" badge and was/now prices.
 * Fixed-amount and fixed-price deals get a percent badge too (worked out from the two prices),
 * matching the product page, which charges applyDeal's price.
 */

import { applyDeal, resolveDealItems, type Deal, type DealRule } from "@/lib/api/promo-deals";
import type { MenuItem } from "@/types/catalog";

export interface DealPricing {
  price: number;
  originalPrice?: number;
  discountPercent?: number;
}

/** Whole percent saved from `was` to `now`; undefined when it rounds to nothing. */
export function percentOff(was: number, now: number): number | undefined {
  if (!(was > 0) || !(now < was)) return undefined;
  const pct = Math.round(((was - now) / was) * 100);
  return pct > 0 ? pct : undefined;
}

export function dealPricing(price: number, rule: DealRule | null | undefined): DealPricing {
  if (!rule || rule.discountType === "bogo") return { price };
  const now = applyDeal(price, rule);
  const pct = percentOff(price, now);
  if (pct == null) return { price };
  return { price: now, originalPrice: price, discountPercent: pct };
}

/** The live deal that covers this product (by SKU or category name), if any. */
export function dealForItem(item: MenuItem, deals: Deal[] | null | undefined): Deal | undefined {
  if (!deals?.length) return undefined;
  return resolveDealItems([item], deals)[0]?.deal;
}
