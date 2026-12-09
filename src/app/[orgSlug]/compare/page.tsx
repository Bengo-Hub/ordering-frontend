"use client";

/**
 * Compare up to four products side by side: price (with a live deal), brand, category,
 * availability, make and model, condition and the options each one comes in. The list lives on
 * this device (store/compare); each product's details are read fresh from the catalogue.
 */

import { useQueries } from "@tanstack/react-query";
import { GitCompareArrows, X } from "lucide-react";
import Link from "next/link";

import { SiteShell } from "@/components/layout/site-shell";
import { WhatsAppBuyButton } from "@/components/catalog/product-card-actions";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { catalogKeys } from "@/hooks/use-catalog";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePromoDeals } from "@/hooks/use-promo-deals";
import { fetchMenuItem } from "@/lib/api/catalog";
import { dealForItem, dealPricing } from "@/lib/deal-pricing";
import { formatMoney, listPrice } from "@/lib/list-price";
import { orderAxes } from "@/lib/order-line";
import { orgRoute } from "@/lib/routes";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useCompareList, useCompareStore } from "@/store/compare";
import type { MenuItem } from "@/types/catalog";

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

/** "Colour: Red, Blue · Size: S, M" from a product's active variants. */
function optionsSummary(item: MenuItem | undefined): string {
  const variants = item?.variants ?? [];
  if (variants.length === 0) return "";
  const axes = new Set<string>();
  for (const v of variants) for (const k of Object.keys(v.attributes ?? {})) if (k) axes.add(k);
  if (axes.size === 0) return variants.map((v) => v.name).join(", ");
  return orderAxes(axes)
    .map((axis) => {
      const values = [...new Set(variants.map((v) => v.attributes?.[axis]).filter(Boolean))];
      return `${titleCase(axis)}: ${values.join(", ")}`;
    })
    .join(" · ");
}

function availability(item: MenuItem | undefined): string {
  if (!item) return "";
  const variantStock = (item.variants ?? [])
    .map((v) => v.onHand)
    .filter((n): n is number => n != null);
  const stock =
    item.availableQuantity ??
    (variantStock.length ? variantStock.reduce((a, b) => a + b, 0) : null);
  if (stock == null) return "Ask the store";
  if (stock <= 0) return "Out of stock";
  return stock <= 5 ? `Only ${stock} left` : "In stock";
}

export default function ComparePage() {
  const orgSlug = useOrgSlug();
  const hydrated = useHydrated();
  const list = useCompareList(orgSlug);
  const remove = useCompareStore((s) => s.remove);
  const clear = useCompareStore((s) => s.clear);
  const { data: deals } = usePromoDeals();
  const details = useQueries({
    queries: list.map((c) => ({
      queryKey: [orgSlug, ...catalogKeys.item(c.id)],
      queryFn: () => fetchMenuItem(orgSlug, c.id),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const columns = list.map((c, i) => {
    const full = details[i]?.data;
    const base = full ? listPrice(full) : (c.originalPrice ?? c.price);
    const pricing = full
      ? dealPricing(base, dealForItem(full, deals)?.rule)
      : { price: c.price, originalPrice: c.originalPrice };
    return { summary: c, full, pricing, currency: full?.currency || c.currency || "KES" };
  });

  const rows: { label: string; value: (col: (typeof columns)[number]) => React.ReactNode }[] = [
    {
      label: "Price",
      value: ({ pricing, currency }) => (
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-bold text-primary">{formatMoney(currency, pricing.price)}</span>
          {pricing.originalPrice != null && pricing.originalPrice > pricing.price && (
            <span className="text-xs text-muted-foreground line-through">
              {formatMoney(currency, pricing.originalPrice)}
            </span>
          )}
        </span>
      ),
    },
    { label: "Brand", value: ({ full }) => full?.brandName || full?.manufacturer || "" },
    { label: "Category", value: ({ full }) => full?.category || "" },
    { label: "Availability", value: ({ full }) => availability(full) },
    { label: "Model", value: ({ full }) => full?.model || "" },
    {
      label: "Condition",
      value: ({ full }) => (full?.condition ? titleCase(full.condition.toLowerCase()) : ""),
    },
    { label: "Options", value: ({ full }) => optionsSummary(full) },
    {
      label: "Description",
      value: ({ full }) =>
        full?.description?.trim() ? (
          <span className="line-clamp-4 text-xs text-muted-foreground">{full.description}</span>
        ) : (
          ""
        ),
    },
  ];
  // Rows no product has a value for are left out.
  const shownRows = rows.filter((r) =>
    columns.some((col) => {
      const v = r.value(col);
      return typeof v === "string" ? v.trim() !== "" : true;
    }),
  );

  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-4 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <GitCompareArrows className="size-6 text-primary" aria-hidden />
            Compare products
          </h1>
          {hydrated && list.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => clear(orgSlug)}>
              Clear all
            </Button>
          )}
        </div>

        {!hydrated ? null : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No products to compare yet. Use the compare button on any product card to add up to
              four.
            </p>
            <Button asChild className="mt-4">
              <Link href={orgRoute(orgSlug, "/catalog")}>Browse catalog</Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table
              className="w-full min-w-[560px] table-fixed border-collapse text-sm"
              data-testid="compare-table"
            >
              <caption className="sr-only">Product comparison</caption>
              <colgroup>
                <col className="w-24 sm:w-36" />
                {columns.map((c) => (
                  <col key={c.summary.id} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <td className="p-3" />
                  {columns.map(({ summary, full, pricing, currency }) => (
                    <th
                      key={summary.id}
                      scope="col"
                      className="p-3 text-left align-top font-normal"
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => remove(orgSlug, summary.id)}
                          aria-label={`Remove ${summary.name} from compare`}
                          className="absolute right-0 top-0 z-10 flex size-8 items-center justify-center rounded-full bg-background/90 shadow"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                        <Link
                          href={summary.href ?? orgRoute(orgSlug, `/catalog/${summary.id}`)}
                          className="block"
                        >
                          <span className="relative mb-2 block aspect-square overflow-hidden rounded-xl bg-muted">
                            <ImageWithFallback
                              src={full?.image ?? summary.image}
                              alt={summary.name}
                              fill
                              sizes="200px"
                              className="object-cover"
                            />
                          </span>
                          <span className="line-clamp-2 font-semibold text-foreground hover:underline">
                            {summary.name}
                          </span>
                        </Link>
                        <div className="mt-2">
                          <WhatsAppBuyButton
                            name={summary.name}
                            price={pricing.price}
                            currency={currency}
                            href={summary.href ?? orgRoute(orgSlug, `/catalog/${summary.id}`)}
                          />
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownRows.map((row) => (
                  <tr key={row.label} className="border-t border-border">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-muted p-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:p-3 sm:text-xs"
                    >
                      {row.label}
                    </th>
                    {columns.map((col) => (
                      <td key={col.summary.id} className="p-3 align-top">
                        {row.value(col) || <span className="text-muted-foreground">-</span>}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-border">
                  <td className="p-3" />
                  {columns.map(({ summary }) => (
                    <td key={summary.id} className="p-3">
                      <Button asChild size="sm" className="w-full">
                        <Link href={summary.href ?? orgRoute(orgSlug, `/catalog/${summary.id}`)}>
                          View and buy
                        </Link>
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
