"use client";

/**
 * Retail product card extras, shared by every retail product grid (home rails and the catalogue):
 * - a hover/focus action rail: Quick view, Compare, Wishlist (always shown on touch screens);
 * - "Buy via WhatsApp", only when the store has its own support phone. It opens a chat prefilled
 *   with the product, price and link; the cart and checkout stay the main way to order.
 */

import { Eye, GitCompareArrows, Heart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { useBrandConfig } from "@/hooks/use-brand";
import { useToggleFavorite } from "@/hooks/use-catalog";
import { formatMoney } from "@/lib/list-price";
import { orgRoute } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { whatsappOrderUrl } from "@/lib/whatsapp";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useAuthStore } from "@/store/auth";
import { COMPARE_LIMIT, useCompareList, useCompareStore } from "@/store/compare";
import { useQuickViewStore, type QuickViewItem } from "@/store/quick-view";

export interface ProductActionItem extends QuickViewItem {
  /** Price after a live deal, when there is one. */
  dealPrice?: number | undefined;
  isFavorite?: boolean | undefined;
}

const railButton =
  "flex size-9 items-center justify-center rounded-full bg-white text-night shadow-md ring-1 ring-black/5 transition hover:scale-110 hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

export function ProductActionRail({
  item,
  className,
}: {
  item: ProductActionItem;
  className?: string;
}) {
  const orgSlug = useOrgSlug();
  const openQuickView = useQuickViewStore((s) => s.open);
  const compareList = useCompareList(orgSlug);
  const toggleCompare = useCompareStore((s) => s.toggle);
  const signedIn = useAuthStore((s) => !!s.user);
  const { mutate: toggleFavorite } = useToggleFavorite(orgSlug);
  const [favorite, setFavorite] = useState(!!item.isFavorite);
  const inCompare = compareList.some((c) => c.id === item.id);
  const compareHref = orgRoute(orgSlug, "/compare");

  const onCompare = () => {
    const result = toggleCompare(orgSlug, {
      id: item.id,
      name: item.name,
      price: item.dealPrice ?? item.price,
      ...(item.dealPrice != null && item.dealPrice < item.price
        ? { originalPrice: item.price }
        : {}),
      currency: item.currency,
      image: item.image,
      href: item.href,
    });
    if (result === "full")
      toast.error(`You can compare up to ${COMPARE_LIMIT} products`, {
        action: { label: "Compare now", onClick: () => window.location.assign(compareHref) },
      });
    else if (result === "added") toast.success(`${item.name} added to compare`);
  };

  const onFavorite = () => {
    if (!signedIn) {
      toast("Sign in to save favourites", {
        action: {
          label: "Sign in",
          onClick: () => window.location.assign(orgRoute(orgSlug, "/auth")),
        },
      });
      return;
    }
    const next = !favorite;
    setFavorite(next);
    toggleFavorite(item.id, {
      onError: () => {
        setFavorite(!next);
        toast.error("Could not update your favourites. Please try again.");
      },
    });
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2 transition-opacity duration-200 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 [@media(hover:none)]:opacity-100",
        className,
      )}
      data-testid="product-action-rail"
    >
      <button
        type="button"
        className={railButton}
        onClick={() => openQuickView(item)}
        aria-label={`Quick view: ${item.name}`}
        title="Quick view"
      >
        <Eye className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={railButton}
        onClick={onCompare}
        aria-pressed={inCompare}
        aria-label={`Compare: ${item.name}`}
        title={inCompare ? "Remove from compare" : "Compare"}
      >
        <GitCompareArrows className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={railButton}
        onClick={onFavorite}
        aria-pressed={favorite}
        aria-label={`Save to favourites: ${item.name}`}
        title="Wishlist"
      >
        <Heart className={cn("size-4", favorite && "fill-current")} aria-hidden />
      </button>
    </div>
  );
}

/** The "Buy via WhatsApp" link, or nothing when the store has no WhatsApp number of its own. */
export function WhatsAppBuyButton({
  name,
  price,
  currency,
  href,
  className,
  size = "sm",
}: {
  name: string;
  price: number;
  currency?: string | undefined;
  href: string;
  className?: string;
  size?: "sm" | "lg";
}) {
  const { data: brand } = useBrandConfig();
  if (!brand?.whatsappPhone) return null;
  const url = whatsappOrderUrl({
    phone: brand.whatsappPhone,
    productName: name,
    priceLabel: formatMoney(currency, price),
    // The product's full address: this site's origin (the store's own domain on one) plus path.
    productUrl: `${typeof window !== "undefined" ? window.location.origin : ""}${href}`,
  });
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="buy-via-whatsapp"
      className={cn(
        "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1f8f4e] font-semibold text-white transition hover:bg-[#187540]",
        size === "sm" ? "min-h-10 px-3 text-xs sm:text-sm" : "min-h-12 px-5 text-sm",
        className,
      )}
    >
      <WhatsAppIcon className="size-4" />
      Buy via WhatsApp
    </a>
  );
}
