"use client";

import React, { useState } from "react";
import { Heart, Plus, ShoppingCart, Zap } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { needsAddToCartModal } from "@/components/catalog/add-to-cart-modal";
import { ProductActionRail, WhatsAppBuyButton } from "@/components/catalog/product-card-actions";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { percentOff } from "@/lib/deal-pricing";
import { cn } from "@/lib/utils";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useCountdown } from "@/hooks/use-countdown";
import { useCartStore } from "@/store/cart";
import { useQuickViewStore } from "@/store/quick-view";
import type { CatalogVariant, ModifierGroup } from "@/types/catalog";

export interface FeaturedItemProps {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency?: string;
  image?: string;
  outletId: string;
  outletName: string;
  category?: string;
  /** Outlet/tenant use_case — drives the SVG placeholder when there's no image. */
  useCase?: string;
  discountPercent?: number;
  originalPrice?: number;
  /** Renders a live countdown badge instead of the plain discount badge — set alongside
   *  dealEndsAt when the matching deal has Promotion.metadata["banner"]["is_flash_sale"]. */
  isFlashSale?: boolean;
  dealEndsAt?: string | null;
  href?: string;
  className?: string;
  onAddToCart?: (id: string) => void;
  /** "carousel" (default): fixed width (w-44/sm:w-60) for use inside a horizontally-scrolling
   *  FeaturedItemsCarousel, which needs an explicit child width since flex rows don't stretch
   *  non-wrapping children. "grid": fills its container (w-full) for use inside a CSS grid,
   *  where a fixed width — even one a caller tries to override via `className` — would fight the
   *  grid track width at the sm: breakpoint and up (className can't cleanly override a
   *  responsive variant class via tailwind-merge, since sm:w-60 and w-full are different variant
   *  groups) and cause cards to overflow their cell and visually overlap their neighbours. */
  variant?: "carousel" | "grid";
  /** Retail extras: the Quick view / Compare / Wishlist rail, an Add to cart button and, when
   *  the store has its own number, Buy via WhatsApp. Off for food and services cards. */
  actions?: boolean;
  isFavorite?: boolean | undefined;
  /** Not rendered by the card itself — carried through so the parent's add-to-cart
   *  handler can decide whether to open the modifier/variant modal. */
  hasVariants?: boolean | undefined;
  variants?: CatalogVariant[] | undefined;
  modifierGroups?: ModifierGroup[] | undefined;
}

export function FeaturedItemCard({
  id,
  name,
  description,
  price,
  currency = "KES",
  image,
  outletId,
  outletName,
  category,
  useCase,
  discountPercent,
  originalPrice,
  isFlashSale,
  dealEndsAt,
  href,
  className,
  onAddToCart,
  variant = "carousel",
  actions = false,
  isFavorite,
  hasVariants,
  variants,
  modifierGroups,
}: FeaturedItemProps) {
  const orgSlug = useOrgSlug();
  const [isWhitelisted, setIsWhitelisted] = useState(false);
  const countdown = useCountdown(isFlashSale ? dealEndsAt : null);
  const addItem = useCartStore((s) => s.addItem);
  const openQuickView = useQuickViewStore((s) => s.open);

  const itemHref = href || (id ? `/${orgSlug}/catalog/${id}` : "#");
  const hasSaving = originalPrice != null && originalPrice > price;
  // A deal's own percent when it has one, else worked out from was/now (fixed-amount deals).
  const badgePercent =
    discountPercent && discountPercent > 0
      ? discountPercent
      : hasSaving
        ? percentOff(originalPrice, price)
        : undefined;
  const listPrice = hasSaving ? originalPrice : price;

  const quickViewItem = {
    id,
    name,
    description,
    price: listPrice,
    currency,
    image,
    outletId,
    outletName,
    category,
    href: itemHref,
    hasVariants,
    variants,
    modifierGroups,
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToCart) {
      onAddToCart(id);
      return;
    }
    if (!actions) return;
    // Options to choose first: the quick view has the picker.
    if (needsAddToCartModal({ hasVariants, modifierGroups })) {
      openQuickView(quickViewItem);
      return;
    }
    addItem({
      id,
      name,
      price,
      ...(outletId ? { outletId } : {}),
      ...(outletName ? { outletName } : {}),
      ...(image ? { image } : {}),
    });
    toast.success(`Added ${name} to cart`);
  };

  const handleWhitelist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsWhitelisted(!isWhitelisted);
  };

  return (
    <div
      data-product-card={id}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl bg-card transition-all hover:shadow-lg",
        actions && "border border-border",
        variant === "carousel" ? "w-44 shrink-0 sm:w-60" : "w-full",
        className,
      )}
    >
      <Link href={itemHref as any} className="flex flex-1 flex-col">
        {/* Image */}
        <div className="relative h-44 w-full overflow-hidden bg-muted sm:h-60">
          <ImageWithFallback
            src={image}
            alt={name}
            useCase={useCase}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="240px"
            iconClassName="size-10"
          />

          {/* Discount / Flash Sale Badge */}
          {(badgePercent || (isFlashSale && countdown)) && (
            <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
              {badgePercent ? (
                <span
                  data-testid="discount-badge"
                  className={cn(
                    "font-semibold text-white",
                    actions
                      ? "flex size-11 items-center justify-center rounded-full bg-sky-600 text-xs shadow-md"
                      : "rounded-full bg-red-500 px-2 py-0.5 text-xs",
                  )}
                >
                  -{badgePercent}%
                </span>
              ) : null}
              {isFlashSale && countdown && (
                <span className="flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <Zap className="size-2.5 fill-white" /> {countdown}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-2 sm:p-3">
          <h3 className="line-clamp-1 text-xs font-semibold text-foreground sm:text-sm">{name}</h3>

          {description && (
            <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground sm:line-clamp-2 sm:text-xs">
              {description}
            </p>
          )}

          {outletName && (
            <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground sm:mt-1 sm:text-xs">
              {outletName}
            </p>
          )}

          {/* Price */}
          <div
            className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2"
            data-testid="card-price"
          >
            <span className={cn("text-sm font-bold", actions ? "text-primary" : "text-foreground")}>
              {currency} {price.toLocaleString()}
            </span>
            {hasSaving && (
              <span className="text-xs text-muted-foreground line-through">
                {currency} {originalPrice.toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </Link>

      {actions ? (
        <>
          <ProductActionRail
            item={{ ...quickViewItem, dealPrice: price, isFavorite }}
            className="absolute right-2 top-2 z-10"
          />
          <div className="flex flex-col gap-1.5 px-2 pb-2 sm:px-3 sm:pb-3">
            <Button size="sm" className="min-h-10 w-full" onClick={handleAddToCart}>
              <ShoppingCart className="mr-1.5 size-4" aria-hidden />
              Add to cart
            </Button>
            <WhatsAppBuyButton name={name} price={price} currency={currency} href={itemHref} />
          </div>
        </>
      ) : (
        <>
          {/* Whitelist Toggle */}
          <button
            onClick={handleWhitelist}
            className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition-all hover:scale-110 sm:size-9"
            aria-label="Add to whitelist"
          >
            <Heart
              className={cn(
                "size-4 transition-colors",
                isWhitelisted ? "fill-red-500 text-red-500" : "text-muted-foreground",
              )}
            />
          </button>

          {/* Add to Cart Button (over the bottom right of the picture) */}
          <Button
            size="icon"
            className="absolute right-2 top-[8.5rem] size-8 rounded-full opacity-0 shadow-lg transition-opacity group-hover:opacity-100 sm:top-[12.5rem]"
            onClick={handleAddToCart}
            aria-label={`Add ${name} to cart`}
          >
            <Plus className="size-4" />
          </Button>
        </>
      )}
    </div>
  );
}

// Horizontal scrollable grid for featured items
export function FeaturedItemsCarousel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("scrollbar-hide flex gap-4 overflow-x-auto pb-2", className)}
      style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
    >
      {children}
    </div>
  );
}
