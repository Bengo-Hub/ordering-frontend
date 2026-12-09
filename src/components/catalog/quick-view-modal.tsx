"use client";

/**
 * Quick view for retail product cards: the gallery on the left, then name, was/now price, a short
 * description, the variant picker, quantity, Add to cart, Buy via WhatsApp and a link to the full
 * product page. Opens at once with what the card knows and fills in the gallery and variants
 * from the product itself. Prices follow the product page: a live deal is applied to the variant
 * price too, and that is the price added to the cart.
 */

import { Minus, Plus, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ItemImageGallery } from "@/components/catalog/item-image-gallery";
import { WhatsAppBuyButton } from "@/components/catalog/product-card-actions";
import { VariantSelector, initialVariantId } from "@/components/catalog/variant-selector";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useCatalogItem } from "@/hooks/use-catalog";
import { useOrderingConfig } from "@/hooks/use-ordering-config";
import { usePromoDeals } from "@/hooks/use-promo-deals";
import { dealForItem, dealPricing } from "@/lib/deal-pricing";
import { formatMoney } from "@/lib/list-price";
import { variantCartFields } from "@/lib/variant-line";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useCartStore } from "@/store/cart";
import { useQuickViewStore, type QuickViewItem } from "@/store/quick-view";
import type { MenuItem } from "@/types/catalog";

/** Description as up to four short points (sentences), the way product quick views list them. */
function bulletPoints(text: string | undefined): string[] {
  return (text ?? "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/^[-*•]\s*/, ""))
    .filter((s) => s.length > 2)
    .slice(0, 4);
}

export function QuickViewModal() {
  const item = useQuickViewStore((s) => s.item);
  const close = useQuickViewStore((s) => s.close);
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="max-h-[92dvh] gap-0 overflow-y-auto p-0 sm:max-w-3xl"
        data-testid="quick-view"
      >
        {item && <QuickViewBody key={item.id} summary={item} onDone={close} />}
      </DialogContent>
    </Dialog>
  );
}

function QuickViewBody({ summary, onDone }: { summary: QuickViewItem; onDone: () => void }) {
  const orgSlug = useOrgSlug();
  const { config: cfg } = useOrderingConfig();
  const { data: full, isLoading } = useCatalogItem(orgSlug, summary.id);
  const { data: deals } = usePromoDeals();
  const addItem = useCartStore((s) => s.addItem);

  const currency = full?.currency || summary.currency || "KES";
  const variants = useMemo(
    () => full?.variants ?? summary.variants ?? [],
    [full?.variants, summary.variants],
  );
  const hasVariants = !!(full?.hasVariants ?? summary.hasVariants) && variants.length > 0;
  const modifierGroups = full?.modifierGroups ?? summary.modifierGroups;
  const needsOptions = (modifierGroups?.length ?? 0) > 0;

  const [variantId, setVariantId] = useState<string | null>(() =>
    initialVariantId(summary.variants),
  );
  // Variants arrive with the product; a lone one starts selected (during render, as React's
  // "adjust state when a prop changes").
  const [seededFrom, setSeededFrom] = useState(summary.variants);
  if (full?.variants && full.variants !== seededFrom) {
    setSeededFrom(full.variants);
    if (!variantId) setVariantId(initialVariantId(full.variants));
  }
  const variant = variants.find((v) => v.id === variantId) ?? null;
  const [qty, setQty] = useState(1);

  const matchItem: MenuItem =
    full ??
    ({
      id: summary.id,
      name: summary.name,
      category: summary.category ?? "",
      categoryId: "",
    } as MenuItem);
  const deal = dealForItem(matchItem, deals);
  const listPrice = hasVariants
    ? (variant?.price ?? full?.priceFrom ?? summary.price)
    : (full?.price ?? summary.price);
  const pricing = dealPricing(listPrice, deal?.rule);
  const images = full?.images?.length
    ? full.images
    : (full?.image ?? summary.image)
      ? [(full?.image ?? summary.image) as string]
      : [];
  const points = bulletPoints(full?.description || summary.description);
  const stock = variant?.onHand ?? full?.availableQuantity;
  const outOfStock = stock != null && stock <= 0;
  const canAdd = !needsOptions && (!hasVariants || !!variant) && !outOfStock;

  const add = () => {
    if (!canAdd) {
      if (hasVariants && !variant) toast.error("Please choose an option");
      return;
    }
    const line = variantCartFields(summary, variant);
    const outletId = summary.outletId || full?.outletId;
    const outletName = summary.outletName || full?.outletName;
    const image = full?.image ?? summary.image;
    addItem({
      id: line.id,
      name: line.name,
      price: pricing.price,
      quantity: qty,
      ...(outletId ? { outletId } : {}),
      ...(outletName ? { outletName } : {}),
      ...(line.inventorySku ? { inventorySku: line.inventorySku } : {}),
      ...(image ? { image } : {}),
      ...(Object.keys(line.metadata).length > 0 ? { metadata: line.metadata } : {}),
    });
    toast.success(`Added ${qty} ${summary.name} to cart`);
    onDone();
  };

  return (
    <div className="grid gap-0 md:grid-cols-2">
      <div className="bg-muted/40 p-4 sm:p-6">
        {isLoading && images.length === 0 ? (
          <Skeleton className="aspect-square w-full rounded-2xl" />
        ) : (
          <ItemImageGallery images={images} alt={summary.name} useCase={cfg.profile} />
        )}
      </div>

      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="space-y-1.5 pr-8">
          {(full?.brandName || full?.category || summary.category) && (
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {[full?.brandName, full?.category || summary.category].filter(Boolean).join(" · ")}
            </p>
          )}
          <DialogTitle className="text-lg font-bold leading-snug sm:text-xl">
            {summary.name}
          </DialogTitle>
          <div className="flex flex-wrap items-baseline gap-2" data-testid="quick-view-price">
            {pricing.originalPrice != null && (
              <span className="text-sm text-muted-foreground line-through">
                {formatMoney(currency, pricing.originalPrice)}
              </span>
            )}
            <span className="font-display text-2xl font-bold text-primary">
              {hasVariants && !variant && full?.priceTo && full.priceTo > listPrice ? "From " : ""}
              {formatMoney(currency, pricing.price)}
            </span>
            {pricing.discountPercent != null && (
              <span className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-bold text-white">
                -{pricing.discountPercent}%
              </span>
            )}
          </div>
          {stock != null && (
            <p className={outOfStock ? "text-sm text-destructive" : "text-sm text-emerald-700"}>
              {outOfStock ? "Out of stock" : stock <= 5 ? `Only ${stock} left` : "In stock"}
            </p>
          )}
        </div>

        {points.length > 0 ? (
          <DialogDescription asChild>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </DialogDescription>
        ) : (
          <DialogDescription className="sr-only">Product quick view</DialogDescription>
        )}

        {hasVariants && (
          <VariantSelector
            variants={variants}
            selectedVariantId={variantId}
            onSelect={setVariantId}
            currency={currency}
          />
        )}

        <div className="mt-auto space-y-3">
          {!needsOptions && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-full border border-border px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  aria-label="Decrease quantity"
                  className="flex size-9 items-center justify-center rounded-full transition hover:bg-muted disabled:opacity-40"
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <span className="w-6 text-center text-sm font-semibold" aria-live="polite">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="flex size-9 items-center justify-center rounded-full transition hover:bg-muted"
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
              <Button className="min-h-12 flex-1" onClick={add} disabled={outOfStock}>
                <ShoppingCart className="mr-2 size-4" aria-hidden />
                Add to cart
              </Button>
            </div>
          )}
          {needsOptions && (
            <Button asChild className="min-h-12 w-full">
              <Link href={summary.href} onClick={onDone}>
                {cfg.selectOptionsLabel}
              </Link>
            </Button>
          )}
          <WhatsAppBuyButton
            name={variant ? variantCartFields(summary, variant).name : summary.name}
            price={pricing.price}
            currency={currency}
            href={summary.href}
            size="lg"
          />
          <Link
            href={summary.href}
            onClick={onDone}
            className="block text-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            View full details
          </Link>
        </div>
      </div>
    </div>
  );
}
