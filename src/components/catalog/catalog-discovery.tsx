"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { normalizeSearchTerm, useDebouncedSearch } from "@bengo-hub/shared-ui-lib/search";
import {
  ChefHatIcon,
  FilterIcon,
  Heart,
  PlusIcon,
  SearchIcon,
  ShieldAlert,
  ShoppingCart as ShoppingCartIcon,
  SproutIcon,
  WheatIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import {
  AddToCartModal,
  needsAddToCartModal,
  type AddToCartModalItem,
} from "@/components/catalog/add-to-cart-modal";
import { CompareTray } from "@/components/catalog/compare-tray";
import { ProductActionRail, WhatsAppBuyButton } from "@/components/catalog/product-card-actions";
import { QuickViewModal } from "@/components/catalog/quick-view-modal";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories, useCatalogItems, useOutlets } from "@/hooks/use-catalog";
import { useOrderingConfig } from "@/hooks/use-ordering-config";
import { usePromoDeals } from "@/hooks/use-promo-deals";
import { useTopSellers } from "@/hooks/use-top-sellers";
import { resolveDealItems } from "@/lib/api/promo-deals";
import { rankBestSellers } from "@/lib/api/top-sellers";
import type { OrderingConfig } from "@/lib/use-case-config";
import { buildCategoryTree, categoryNodeContains } from "@/lib/category-tree";
import { dealForItem, dealPricing } from "@/lib/deal-pricing";
import { formatListPrice, formatMoney, hasPriceRange, listPrice } from "@/lib/list-price";
import { orgRoute } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useCartStore } from "@/store/cart";
import type { CatalogVariant, DietaryTag, ModifierGroup } from "@/types/catalog";

/** Sort keys the storefront's own dropdown offers. Only "newest" is a real backend sort key
 *  (see fetchMenuItems) — the others are resolved client-side over an over-fetched batch (see
 *  SPECIAL_LISTING_BATCH_SIZE below), same posture as the homepage's deal/best-seller rails. */
type CatalogSort = "default" | "newest" | "best_selling" | "price_asc" | "price_desc";

type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: string;
  priceValue: number;
  category: string;
  categoryId: string;
  dietary: DietaryTag[];
  feature?: "recommended" | "new";
  image?: string;
  outletId?: string;
  outletName?: string;
  isFavorite?: boolean | undefined;
  manufacturer?: string | undefined;
  model?: string | undefined;
  condition?: string | undefined;
  brandId?: string | undefined;
  brandName?: string | undefined;
  availableQuantity?: number | undefined;
  hasVariants?: boolean | undefined;
  variants?: CatalogVariant[] | undefined;
  modifierGroups?: ModifierGroup[] | undefined;
  currency?: string | undefined;
  /** Set when a live deal applies: the list price before it, as a number and a label. */
  listPriceValue?: number | undefined;
  originalPriceLabel?: string | undefined;
  discountPercent?: number | undefined;
} & Record<string, any>;

function DiscoveryMenuItem({
  item,
  orgSlug,
  onAddToCart,
  cfg,
  index = 0,
}: {
  item: MenuItem;
  orgSlug: string;
  onAddToCart: (item: MenuItem) => void;
  cfg: OrderingConfig;
  index?: number;
}) {
  const opensModal = needsAddToCartModal(item);
  const itemUrl = item.id
    ? `/${orgSlug}/catalog/${item.id}${item.outletId ? `?outlet=${item.outletId}` : ""}`
    : "#";
  return (
    <div
      data-menu-item-id={item.id}
      data-product-card={item.id}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-lg sm:rounded-3xl"
    >
      <Link
        href={itemUrl}
        prefetch={false}
        className="flex flex-1 cursor-pointer flex-col justify-between active:scale-[0.99]"
      >
        {/* Image - Responsive height */}
        <div className="relative h-44 w-full overflow-hidden bg-muted sm:h-52 md:h-60">
          <ImageWithFallback
            src={item.image}
            alt={item.name}
            useCase={cfg.profile}
            fill
            className="object-cover transition-transform duration-300 hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            loading={index < 4 ? "eager" : "lazy"}
            priority={index < 2}
          />
          {item.discountPercent ? (
            <span
              data-testid="discount-badge"
              className="absolute left-2 top-2 flex size-11 items-center justify-center rounded-full bg-sky-600 text-xs font-semibold text-white shadow-md"
            >
              -{item.discountPercent}%
            </span>
          ) : null}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-4 sm:p-6">
          <div className="space-y-2 sm:space-y-3">
            <header className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-foreground sm:text-lg">{item.name}</h3>
                {cfg.showMakeModel && (item.manufacturer || item.model) && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {[item.manufacturer, item.model].filter(Boolean).join(" · ")}
                  </p>
                )}
                {cfg.showMakeModel && item.condition && item.condition !== "NEW" && (
                  <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {item.condition.replace(/_/g, " ")}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                {item.feature === "recommended" ? (
                  <span className="rounded-full bg-brand-muted px-2 py-0.5 text-[10px] font-medium text-brand-emphasis sm:px-3 sm:py-1 sm:text-xs">
                    ⭐
                  </span>
                ) : null}
                {item.feature === "new" ? (
                  <span className="rounded-full bg-brand-emphasis/10 px-2 py-0.5 text-[10px] font-medium text-brand-emphasis sm:px-3 sm:py-1 sm:text-xs">
                    New
                  </span>
                ) : null}
              </div>
            </header>
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {item.description}
            </p>
          </div>
          <footer className="mt-4 space-y-3 sm:mt-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex flex-wrap items-baseline gap-x-2" data-testid="card-price">
                <span className="text-base font-semibold text-foreground sm:text-sm">
                  {item.price}
                </span>
                {item.originalPriceLabel && (
                  <span className="text-xs text-muted-foreground line-through">
                    {item.originalPriceLabel}
                  </span>
                )}
              </span>
              <div className="flex flex-wrap gap-1">
                {item.dietary.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-brand-muted px-1.5 py-0.5 text-[10px] font-medium text-brand-dark sm:px-2 sm:text-[11px]"
                  >
                    {dietaryFilterOpts.find((f) => f.value === tag)?.label ?? tag}
                  </span>
                ))}
              </div>
            </div>
          </footer>
        </div>
      </Link>
      <div className="space-y-2 px-4 pb-4 sm:px-6 sm:pb-6">
        <Button
          onClick={() => onAddToCart(item)}
          className="min-h-[48px] w-full"
          size="sm"
          variant={opensModal ? "outline" : "default"}
        >
          <ShoppingCartIcon className="mr-2 size-4" />
          {opensModal ? cfg.selectOptionsLabel : cfg.ctaLabel}
        </Button>
        <WhatsAppBuyButton
          name={item.name}
          price={item.priceValue}
          currency={item.currency}
          href={itemUrl}
          className="min-h-11"
        />
      </div>
      <ProductActionRail
        className="absolute right-2 top-2 z-10"
        item={{
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.listPriceValue ?? item.priceValue,
          dealPrice: item.priceValue,
          currency: item.currency,
          image: item.image,
          outletId: item.outletId,
          outletName: item.outletName,
          category: item.category,
          href: itemUrl,
          hasVariants: item.hasVariants,
          variants: item.variants,
          modifierGroups: item.modifierGroups,
          isFavorite: item.isFavorite,
        }}
      />
    </div>
  );
}

/**
 * Facebook-style skeleton placeholder matching DiscoveryMenuItem's real layout —
 * shown for the initial catalog fetch so the grid never blocks on a spinner/text
 * message. Individual item images resolve independently inside ImageWithFallback
 * once real data arrives, so this only covers the "no data yet at all" gap.
 */
function MenuItemCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm sm:rounded-3xl">
      <Skeleton className="h-44 w-full rounded-none sm:h-52 md:h-60" />
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-6">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-24 rounded-md" />
        </div>
      </div>
    </div>
  );
}

/** A menu-section chip in the sticky app bar (pill, thumb-sized, scrolls sideways). */
function SectionChip({
  active,
  small,
  onClick,
  children,
}: {
  active: boolean;
  small?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 whitespace-nowrap rounded-full border font-semibold transition-colors",
        small ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm",
        active
          ? "border-transparent bg-brand text-brand-contrast shadow-soft"
          : "border-border bg-card text-muted-foreground hover:border-brand-emphasis hover:text-brand-emphasis",
      )}
    >
      {children}
    </button>
  );
}

/**
 * App-style menu row for food/services catalogs: name, short description and price on the left,
 * an optional thumbnail and a round add button on the right, like a delivery app's menu list.
 * Items without a picture get no image block at all (no grey placeholders): many venues run a
 * text-only menu. Tapping the row opens the item; the + adds it (or opens options).
 */
function MenuRow({
  item,
  orgSlug,
  onAddToCart,
  cfg,
}: {
  item: MenuItem;
  orgSlug: string;
  onAddToCart: (item: MenuItem) => void;
  cfg: OrderingConfig;
}) {
  const opensModal = needsAddToCartModal(item);
  const itemUrl = item.id
    ? `/${orgSlug}/catalog/${item.id}${item.outletId ? `?outlet=${item.outletId}` : ""}`
    : "#";
  return (
    <Link
      href={itemUrl}
      prefetch={false}
      data-menu-item-id={item.id}
      className="group flex min-h-[96px] items-stretch gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm transition hover:border-brand-emphasis/40 hover:shadow-md active:scale-[0.99]"
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug text-foreground">{item.name}</h3>
          {item.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-foreground">{item.price}</span>
          {item.dietary.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-brand-muted px-1.5 py-0.5 text-[10px] font-medium text-brand-dark"
            >
              {dietaryFilterOpts.find((f) => f.value === tag)?.label ?? tag}
            </span>
          ))}
        </div>
      </div>
      <div className="relative flex shrink-0 flex-col items-end justify-between">
        {item.image ? (
          <div className="relative size-20 overflow-hidden rounded-xl bg-muted sm:size-24">
            <ImageWithFallback
              src={item.image}
              alt={item.name}
              useCase={cfg.profile}
              fill
              className="object-cover"
              sizes="96px"
              loading="lazy"
            />
          </div>
        ) : (
          <span aria-hidden className="size-0" />
        )}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onAddToCart(item);
          }}
          aria-label={
            opensModal ? `${cfg.selectOptionsLabel}: ${item.name}` : `${cfg.ctaLabel}: ${item.name}`
          }
          className={cn(
            "relative z-10 flex size-10 items-center justify-center rounded-full bg-brand text-brand-contrast shadow-md transition hover:scale-105 active:scale-95",
            item.image && "-mt-5 mr-1 ring-4 ring-card",
          )}
        >
          <PlusIcon className="size-5" />
        </button>
      </div>
    </Link>
  );
}

const dietaryFilterOpts: Array<{ value: DietaryTag; label: string; icon: React.ReactNode }> = [
  { value: "vegan", label: "Vegan", icon: <SproutIcon className="size-4" aria-hidden /> },
  { value: "vegetarian", label: "Vegetarian", icon: <SproutIcon className="size-4" aria-hidden /> },
  { value: "glutenFree", label: "Gluten Free", icon: <WheatIcon className="size-4" aria-hidden /> },
  { value: "spicy", label: "Spicy", icon: <FilterIcon className="size-4" aria-hidden /> },
  {
    value: "chefSpecial",
    label: "Chef Special",
    icon: <ChefHatIcon className="size-4" aria-hidden />,
  },
];

const MENU_PAGE_SIZE = 24;
// Sort keys resolved client-side (best_selling/price_asc/price_desc) or the flash_sale filter
// need the WHOLE matching set before sorting/paginating, not just one server page — mirrors the
// homepage's own bounded over-fetch for the same reason (deal/best-seller matching there caps at
// 60). 200 is a reasonable ceiling for a single storefront catalog view.
const SPECIAL_LISTING_BATCH_SIZE = 200;

type MenuDiscoveryProps = {
  initialCategory?: string | undefined;
  initialOutlet?: string | undefined;
  initialSearch?: string | undefined;
  initialDietary?: string[] | undefined;
  /** Optional deep-link action, e.g. /menu?item_id=...&action=add-to-cart|view|whitelist */
  initialItemId?: string | undefined;
  initialAction?: string | undefined;
  initialFavoriteOnly?: boolean | undefined;
  /** "newest" (real backend sort) | "best_selling" | "price_asc" | "price_desc" (client-side). */
  initialSort?: string | undefined;
  /** Only "flash_sale" is recognized today — matches the homepage's Flash Sales rail. */
  initialFilter?: string | undefined;
  initialBrand?: string | undefined;
};

export function MenuDiscovery({
  initialCategory,
  initialOutlet,
  initialSearch,
  initialDietary,
  initialItemId,
  initialAction,
  initialFavoriteOnly,
  initialSort,
  initialFilter,
  initialBrand,
}: MenuDiscoveryProps = {}) {
  const orgSlug = useOrgSlug();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeCategoryId, setActiveCategoryId] = useState<string | "all">(
    initialCategory ?? "all",
  );
  const [activeOutletId, setActiveOutletId] = useState<string>(initialOutlet ?? "");
  const [activeDietary, setActiveDietary] = useState<DietaryTag[]>(
    (initialDietary as DietaryTag[]) ?? [],
  );
  const [favoriteOnly, setFavoriteOnly] = useState(initialFavoriteOnly ?? false);
  const [sort, setSort] = useState<CatalogSort>((initialSort as CatalogSort) || "default");
  const [specialFilter, setSpecialFilter] = useState<string>(initialFilter ?? "");
  const [brandId, setBrandId] = useState<string>(initialBrand ?? "");
  // Variant size/colour chips from the listing facets ({ size: "M" }), filtered server side.
  const [attrFilter, setAttrFilter] = useState<Record<string, string>>({});
  // Price/in-stock filters: applied via an explicit "Apply" button (matches the reference
  // filter bar), not live-as-you-type — draft state is separate from what's actually applied.
  const [minPriceDraft, setMinPriceDraft] = useState("");
  const [maxPriceDraft, setMaxPriceDraft] = useState("");
  const [inStockDraft, setInStockDraft] = useState(false);
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | undefined>(undefined);
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | undefined>(undefined);
  const [appliedInStockOnly, setAppliedInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  // The box updates on every key; the catalogue is only queried once typing pauses (or on
  // Enter), and a new term starts again from the first page.
  const search = useDebouncedSearch({
    initial: initialSearch ?? "",
    onTermChange: () => setPage(1),
  });
  const { setValue: setSearchValue, term: searchTerm } = search;
  // Latest searched term for the URL-search effect below, kept current after each commit (refs
  // are not written during render).
  const searchTermRef = useRef(searchTerm);
  useEffect(() => {
    searchTermRef.current = searchTerm;
  }, [searchTerm]);
  const [modalItem, setModalItem] = useState<AddToCartModalItem | null>(null);
  const addItem = useCartStore((state) => state.addItem);

  const { data: outletsData } = useOutlets(orgSlug, undefined, 1, 50);
  const outlets = outletsData?.data ?? [];
  const firstOutletId = outlets[0]?.id ?? undefined;

  // Adapt the storefront to the browsed outlet's vertical: a hardware/electronics
  // shop, a restaurant, a pharmacy and a ticketed event must not render the same
  // food-oriented menu. cfg/copy drive layout, CTA labels, dietary filters, etc.;
  // effectiveUseCase also gates which categories the backend returns.
  const browsedOutlet = outlets.find((o) => o.id === (activeOutletId || firstOutletId));
  const {
    config: cfg,
    copy,
    useCase: effectiveUseCase,
  } = useOrderingConfig(browsedOutlet?.businessType);

  const { data: categoriesData } = useCategories(orgSlug, firstOutletId, effectiveUseCase);
  const categoriesFromApi = useMemo(() => categoriesData ?? [], [categoriesData]);
  // Menu sections = top-level categories in menu order, each with its sub-sections.
  const sectionTree = useMemo(() => buildCategoryTree(categoriesFromApi), [categoriesFromApi]);
  const activeSection = useMemo(
    () => sectionTree.find((node) => categoryNodeContains(node, activeCategoryId)),
    [sectionTree, activeCategoryId],
  );
  // Food menus open on their first section (like a delivery app's menu screen), not an
  // alphabetical "All" list. Only on first load with no category/search in the URL; once the
  // customer picks a chip (including "All") their choice stands.
  // Adjusted during render (React's "adjust state when a prop changes"), once.
  const [openedOnFirstSection, setOpenedOnFirstSection] = useState(false);
  if (
    !openedOnFirstSection &&
    cfg.productLayout !== "compact" &&
    !initialCategory &&
    !initialSearch &&
    sectionTree.length > 0
  ) {
    setOpenedOnFirstSection(true);
    setActiveCategoryId(sectionTree[0].id);
  }

  // A sort/filter that needs the whole matching set before ranking (best-sellers, flash-sale
  // discount matching, or a simple price sort applied across more than one server page) switches
  // this view into "special listing" mode: one bounded over-fetch + client-side
  // sort/filter/paginate, instead of the normal server-paginated flow.
  // Price sorts and the price range are applied by ordering-backend across the whole catalogue,
  // so they stay on the normal server-paginated flow.
  const isSpecialListing = sort === "best_selling" || specialFilter === "flash_sale";

  const filters = useMemo(
    () => ({
      ...(activeCategoryId && activeCategoryId !== "all" && { category: activeCategoryId }),
      ...(activeOutletId && { outletId: activeOutletId }),
      ...(searchTerm && { search: searchTerm }),
      ...(activeDietary.length > 0 && { dietary: activeDietary }),
      ...(favoriteOnly && { favoriteOnly: true }),
      ...(brandId && { brandId }),
      ...((sort === "newest" || sort === "price_asc" || sort === "price_desc") && { sort }),
      ...(appliedMinPrice != null && { minPrice: appliedMinPrice }),
      ...(appliedMaxPrice != null && { maxPrice: appliedMaxPrice }),
      ...(Object.keys(attrFilter).length > 0 && { attrs: attrFilter }),
      withFacets: true,
    }),
    [
      activeCategoryId,
      activeOutletId,
      searchTerm,
      activeDietary,
      favoriteOnly,
      brandId,
      sort,
      appliedMinPrice,
      appliedMaxPrice,
      attrFilter,
    ],
  );

  const {
    data: normalPage,
    isPending: normalPending,
    error: normalError,
  } = useCatalogItems(orgSlug, filters, page, MENU_PAGE_SIZE, !isSpecialListing);
  const {
    data: specialPage,
    isPending: specialPending,
    error: specialError,
  } = useCatalogItems(orgSlug, filters, 1, SPECIAL_LISTING_BATCH_SIZE, isSpecialListing);
  const { data: deals } = usePromoDeals();
  const { data: topSellerSales } = useTopSellers();

  const isPending = isSpecialListing ? specialPending : normalPending;
  const itemsError = isSpecialListing ? specialError : normalError;

  // Special-listing pipeline: rank/filter the whole over-fetched batch, then paginate the
  // RESULT client-side (not the raw batch) so page 2+ shows the next slice of the ranked set.
  const specialRankedItems = useMemo(() => {
    if (!isSpecialListing) return [];
    const batch = specialPage?.data ?? [];
    if (specialFilter === "flash_sale") {
      return resolveDealItems(batch, deals ?? []).map(({ item }) => item);
    }
    if (sort === "best_selling") {
      return rankBestSellers(batch, topSellerSales ?? [], batch.length);
    }
    return batch;
  }, [isSpecialListing, specialPage, specialFilter, deals, sort, topSellerSales]);

  const apiItems = useMemo(() => {
    if (isSpecialListing) {
      return specialRankedItems.slice((page - 1) * MENU_PAGE_SIZE, page * MENU_PAGE_SIZE);
    }
    return normalPage?.data ?? [];
  }, [isSpecialListing, specialRankedItems, page, normalPage]);

  const totalPages = isSpecialListing
    ? Math.max(1, Math.ceil(specialRankedItems.length / MENU_PAGE_SIZE))
    : (normalPage?.meta?.totalPages ?? 1);
  const total = isSpecialListing ? specialRankedItems.length : (normalPage?.meta?.total ?? 0);

  // The server applies the price range; the in-stock filter still runs on the loaded page.
  const visibleItems = useMemo(
    () =>
      apiItems.filter(
        (m) => !(appliedInStockOnly && m.availableQuantity != null && m.availableQuantity <= 0),
      ),
    [apiItems, appliedInStockOnly],
  );
  const facets = (isSpecialListing ? specialPage : normalPage)?.facets;

  const menuItems: MenuItem[] = useMemo(
    () =>
      visibleItems.map((m) => {
        // A live deal sets the card price, its -% badge and the struck-through list price; the
        // cart line takes the same price the product page charges (checkout re-prices anyway).
        const pricing = dealPricing(listPrice(m), dealForItem(m, deals)?.rule);
        return {
          id: m.id,
          name: m.name,
          description: m.description ?? "",
          price:
            pricing.originalPrice != null
              ? `${hasPriceRange(m) ? "From " : ""}${formatMoney(m.currency, pricing.price)}`
              : formatListPrice(m, m.currency),
          priceValue: pricing.price,
          ...(pricing.originalPrice != null
            ? {
                listPriceValue: pricing.originalPrice,
                originalPriceLabel: formatMoney(m.currency, pricing.originalPrice),
                discountPercent: pricing.discountPercent,
              }
            : {}),
          currency: m.currency,
          category: m.category || "Other",
          categoryId: m.categoryId ?? "",
          dietary: (m.dietary ?? []) as DietaryTag[],
          ...(m.image != null && m.image !== "" && { image: m.image }),
          // A product several outlets sell has no outlet of its own: it is ordered from the outlet
          // being browsed, so checkout and the delivery quote use that outlet.
          outletId: m.outletId || activeOutletId,
          outletName: m.outletName,
          isFavorite: m.isFavorite,
          manufacturer: m.manufacturer,
          model: m.model,
          condition: m.condition,
          brandName: m.brandName,
          availableQuantity: m.availableQuantity,
          hasVariants: m.hasVariants,
          variants: m.variants,
          modifierGroups: m.modifierGroups,
          ...(m.featured && { feature: "recommended" as const }),
        };
      }),
    [visibleItems, activeOutletId, deals],
  );

  const updateUrl = useCallback(
    (updates: {
      category?: string | undefined;
      outlet?: string | undefined;
      search?: string | undefined;
      dietary?: string | undefined;
      sort?: string | undefined;
      filter?: string | undefined;
      brand?: string | undefined;
    }) => {
      const p = new URLSearchParams(searchParams?.toString() ?? "");
      if (updates.category !== undefined)
        updates.category && updates.category !== "all"
          ? p.set("category", updates.category)
          : p.delete("category");
      if (updates.outlet !== undefined)
        updates.outlet ? p.set("outlet", updates.outlet) : p.delete("outlet");
      if (updates.search !== undefined)
        updates.search ? p.set("search", updates.search) : p.delete("search");
      if (updates.dietary !== undefined)
        updates.dietary ? p.set("dietary", updates.dietary) : p.delete("dietary");
      if (updates.sort !== undefined)
        updates.sort && updates.sort !== "default" ? p.set("sort", updates.sort) : p.delete("sort");
      if (updates.filter !== undefined)
        updates.filter ? p.set("filter", updates.filter) : p.delete("filter");
      if (updates.brand !== undefined)
        updates.brand ? p.set("brand", updates.brand) : p.delete("brand");
      const q = p.toString();
      router.replace(q ? `?${q}` : window.location.pathname, { scroll: false });
    },
    [router, searchParams],
  );

  // Filters arriving from the URL (a shared link, back/forward) replace the current ones. Applied
  // during render when the URL values change, and once on mount as before (React's "adjust state
  // when a prop changes"); compared by value, so a re-parsed dietary list is not a change.
  const urlFiltersKey = JSON.stringify([
    initialCategory,
    initialOutlet,
    initialDietary,
    initialFavoriteOnly,
    initialSort,
    initialFilter,
    initialBrand,
  ]);
  const [seenUrlFiltersKey, setSeenUrlFiltersKey] = useState<string | null>(null);
  if (seenUrlFiltersKey !== urlFiltersKey) {
    setSeenUrlFiltersKey(urlFiltersKey);
    if (initialCategory != null) setActiveCategoryId(initialCategory || "all");
    if (initialOutlet != null) setActiveOutletId(initialOutlet);
    if (initialDietary != null) setActiveDietary(initialDietary as DietaryTag[]);
    if (initialFavoriteOnly != null) setFavoriteOnly(initialFavoriteOnly);
    if (initialSort != null) setSort((initialSort as CatalogSort) || "default");
    if (initialFilter != null) setSpecialFilter(initialFilter);
    if (initialBrand != null) setBrandId(initialBrand);
  }

  // A search arriving from the URL (a shared link, back/forward) is searched at once. When the
  // URL only echoes the term already searched here, the box is left alone so text typed since
  // then is kept.
  useEffect(() => {
    if (initialSearch == null) return;
    if (normalizeSearchTerm(initialSearch) === searchTermRef.current) return;
    setSearchValue(initialSearch, { immediate: true });
  }, [initialSearch, setSearchValue]);

  const toModalItem = (item: MenuItem): AddToCartModalItem => ({
    id: item.id,
    name: item.name,
    description: item.description,
    price: item.priceValue,
    image: item.image,
    outletId: item.outletId,
    outletName: item.outletName,
    hasVariants: item.hasVariants,
    variants: item.variants,
    modifierGroups: item.modifierGroups,
  });

  const addToCartNow = (item: MenuItem) => {
    addItem({
      id: item.id,
      name: item.name,
      price: item.priceValue,
      ...(item.outletId && { outletId: item.outletId }),
      ...(item.outletName && { outletName: item.outletName }),
    });
    toast.success(`Added ${item.name} to cart`);
  };

  const handleAddToCart = (item: MenuItem) => {
    // Variant/modifier products open the quick add-to-cart modal so the customer can
    // configure their selection without leaving the grid (mirrors Uber Eats).
    if (needsAddToCartModal(item)) {
      setModalItem(toModalItem(item));
      return;
    }
    addToCartNow(item);
  };

  // Deep-linked item actions from /menu?item_id=&action=, handled once per link as soon as the
  // item is on the page. Opening the add-to-cart modal is state, so it happens during render
  // (React's "adjust state when a prop changes"); adding to the cart, the toast and scrolling
  // are side effects and run in the effect below.
  const deepLinkKey = initialItemId && initialAction ? `${initialItemId}|${initialAction}` : null;
  const deepLinkTarget = deepLinkKey ? menuItems.find((m) => m.id === initialItemId) : undefined;
  const [handledDeepLink, setHandledDeepLink] = useState<string | null>(null);
  if (deepLinkKey && deepLinkTarget && handledDeepLink !== deepLinkKey) {
    setHandledDeepLink(deepLinkKey);
    if (initialAction === "add-to-cart" && needsAddToCartModal(deepLinkTarget)) {
      setModalItem(toModalItem(deepLinkTarget));
    }
  }
  const actedDeepLink = useRef<string | null>(null);
  useEffect(() => {
    if (!handledDeepLink || actedDeepLink.current === handledDeepLink) return;
    actedDeepLink.current = handledDeepLink;
    const target = menuItems.find((m) => m.id === initialItemId);
    if (!target) return;
    const action = initialAction as "add-to-cart" | "view" | "whitelist";

    if (action === "add-to-cart") {
      if (!needsAddToCartModal(target)) addToCartNow(target);
      toast.success(`Added ${target.name} to cart`);
    } else if (action === "view") {
      // Scroll to the item card and highlight; for now just scroll into view.
      const el = document.querySelector<HTMLElement>(`[data-menu-item-id="${target.id}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // Whitelist action intentionally no-op here; reserved for future feature flags.
  }, [handledDeepLink, menuItems, initialItemId, initialAction, addToCartNow]);

  const isSubscriptionError =
    (itemsError as any)?.response?.status === 402 ||
    (itemsError as any)?.response?.data?.code === "subscription_inactive";

  if (isSubscriptionError) {
    return (
      <section className="border-t border-border bg-card py-8 sm:py-12 md:py-16">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 px-4 py-20 text-center">
          <ShieldAlert className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-xl font-semibold text-foreground">Menu Temporarily Unavailable</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            This menu is currently unavailable. Please check back later or contact the venue
            directly.
          </p>
        </div>
      </section>
    );
  }

  const selectCategory = (id: string) => {
    setActiveCategoryId(id);
    setPage(1);
    updateUrl({ category: id === "all" ? undefined : id });
  };

  return (
    <section className="bg-background pb-24 md:pb-12">
      {/* App bar: title + search + menu sections, pinned under the site header like a native
          app's menu screen. Sections are the top-level categories in menu order; a section with
          sub-sections (Wines > Red / White / House) shows them in a second row. */}
      <div className="sticky top-[var(--site-header-h,4rem)] z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto w-full max-w-6xl space-y-2 px-4 pb-2 pt-3">
          <div className="flex items-center gap-3">
            <h1 className="shrink-0 text-lg font-bold text-foreground sm:text-xl">
              {cfg.profile === "hospitality" ? "Menu" : copy.itemLabelPlural}
            </h1>
            <label htmlFor="menu-search" className="sr-only">
              Search {copy.itemLabelPlural.toLowerCase()}
            </label>
            <div className="relative min-w-0 flex-1 md:ml-auto md:max-w-md">
              <SearchIcon
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="menu-search"
                type="search"
                inputMode="search"
                placeholder={copy.searchPlaceholder}
                {...search.inputProps}
                // Leaving the box only records the term already searched in the URL; it never
                // starts a search of its own.
                onBlur={() => updateUrl({ search: searchTerm || undefined })}
                onKeyDown={(e) => {
                  search.inputProps.onKeyDown(e);
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    updateUrl({ search: normalizeSearchTerm(search.value) || undefined });
                  }
                }}
                className="h-10 rounded-full pl-10"
              />
            </div>
          </div>
          <nav
            aria-label="Menu sections"
            className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <SectionChip active={activeCategoryId === "all"} onClick={() => selectCategory("all")}>
              All
            </SectionChip>
            {sectionTree.map((node) => (
              <SectionChip
                key={node.id}
                active={categoryNodeContains(node, activeCategoryId)}
                onClick={() => selectCategory(node.id)}
              >
                {node.name}
              </SectionChip>
            ))}
          </nav>
          {activeSection && activeSection.children.length > 0 && (
            <nav
              aria-label={`${activeSection.name} sub-sections`}
              className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <SectionChip
                small
                active={activeCategoryId === activeSection.id}
                onClick={() => selectCategory(activeSection.id)}
              >
                All {activeSection.name}
              </SectionChip>
              {activeSection.children.map((child) => (
                <SectionChip
                  small
                  key={child.id}
                  active={categoryNodeContains(child, activeCategoryId)}
                  onClick={() => selectCategory(child.id)}
                >
                  {child.name}
                </SectionChip>
              ))}
            </nav>
          )}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pt-4 sm:gap-5">
        {activeCategoryId !== "all" && (
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            {categoriesFromApi.find((c) => c.id === activeCategoryId)?.name ?? copy.itemLabelPlural}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {total} {total === 1 ? "item" : "items"}
            </span>
          </h2>
        )}

        {/* Sort + price/stock filter bar — retail/wholesale product listings only (a food/
            services catalog has no "Most Popular by sales"/price-range shopping pattern). */}
        {cfg.productLayout === "compact" && (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <Input
              type="number"
              inputMode="numeric"
              placeholder={facets?.priceMin ? `Min ${facets.priceMin.toLocaleString()}` : "Min KES"}
              aria-label="Minimum price"
              value={minPriceDraft}
              onChange={(e) => setMinPriceDraft(e.target.value)}
              className="sm:w-28"
            />
            <Input
              type="number"
              inputMode="numeric"
              placeholder={facets?.priceMax ? `Max ${facets.priceMax.toLocaleString()}` : "Max KES"}
              aria-label="Maximum price"
              value={maxPriceDraft}
              onChange={(e) => setMaxPriceDraft(e.target.value)}
              className="sm:w-28"
            />
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={inStockDraft}
                onChange={(e) => setInStockDraft(e.target.checked)}
                className="size-4 rounded border-border"
              />
              In Stock
            </label>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setAppliedMinPrice(minPriceDraft.trim() ? Number(minPriceDraft) : undefined);
                setAppliedMaxPrice(maxPriceDraft.trim() ? Number(maxPriceDraft) : undefined);
                setAppliedInStockOnly(inStockDraft);
                setPage(1);
              }}
            >
              Apply
            </Button>

            <label htmlFor="menu-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="menu-sort"
              value={sort}
              onChange={(e) => {
                const next = e.target.value as CatalogSort;
                setSort(next);
                setPage(1);
                updateUrl({ sort: next });
              }}
              className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground sm:ml-auto"
            >
              <option value="default">Most Popular</option>
              <option value="best_selling">Best Selling</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        )}

        {/* Size/colour facets: one chip row per variant axis, real product counts. */}
        {cfg.productLayout === "compact" &&
          Object.entries(facets?.attributes ?? {})
            .filter(([axis, values]) => values.length > 1 || !!attrFilter[axis])
            .map(([axis, values]) => (
              <nav
                key={axis}
                aria-label={`Filter by ${axis}`}
                className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <span className="shrink-0 text-xs font-medium capitalize text-muted-foreground">
                  {axis}
                </span>
                {values.map((v) => (
                  <SectionChip
                    small
                    key={v.name}
                    active={attrFilter[axis]?.toLowerCase() === v.name.toLowerCase()}
                    onClick={() => {
                      setAttrFilter((prev) => {
                        const next = { ...prev };
                        if (next[axis]?.toLowerCase() === v.name.toLowerCase()) delete next[axis];
                        else next[axis] = v.name;
                        return next;
                      });
                      setPage(1);
                    }}
                  >
                    {v.name}
                    <span className="ml-1 text-muted-foreground">({v.count})</span>
                  </SectionChip>
                ))}
              </nav>
            ))}

        {/* Brand facet: real counts for the current selection, from the listing's facets. */}
        {cfg.productLayout === "compact" && ((facets?.brands.length ?? 0) > 1 || !!brandId) && (
          <nav
            aria-label="Filter by brand"
            className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {brandId && (
              <SectionChip
                small
                active={false}
                onClick={() => {
                  setBrandId("");
                  setPage(1);
                  updateUrl({ brand: undefined });
                }}
              >
                All brands
              </SectionChip>
            )}
            {facets?.brands
              .filter((b) => b.id)
              .map((b) => (
                <SectionChip
                  small
                  key={b.id}
                  active={brandId === b.id}
                  onClick={() => {
                    const next = brandId === b.id ? "" : (b.id ?? "");
                    setBrandId(next);
                    setPage(1);
                    updateUrl({ brand: next || undefined });
                  }}
                >
                  {b.name}
                  <span className="ml-1 text-muted-foreground">({b.count})</span>
                </SectionChip>
              ))}
          </nav>
        )}

        {/* Outlet filter when multiple */}
        {outlets.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <span className="self-center text-xs text-muted-foreground">Outlet:</span>
            {outlets.map((out) => (
              <Button
                key={out.id}
                type="button"
                size="sm"
                variant={activeOutletId === out.id ? "default" : "outline"}
                onClick={() => {
                  setActiveOutletId(activeOutletId === out.id ? "" : out.id);
                  setPage(1);
                  updateUrl({ outlet: activeOutletId === out.id ? undefined : out.id });
                }}
                className="shrink-0"
              >
                {out.name}
              </Button>
            ))}
          </div>
        )}

        {/* Dietary filters */}
        <div className="flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-x-visible sm:pb-0">
          <button
            type="button"
            onClick={() => {
              router.push(orgRoute(orgSlug, "/favorites"));
            }}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              initialAction === "whitelist"
                ? "border-red-500 bg-red-50 text-red-600"
                : "border-border text-muted-foreground hover:border-red-500 hover:text-red-600",
            )}
          >
            <Heart
              className={cn("size-4", initialAction === "whitelist" && "fill-current")}
              aria-hidden
            />
            <span>Favorites</span>
          </button>
          {/* Dietary filters only make sense for food verticals (vegan/gluten-free/etc.) —
              hidden for retail/pharmacy/services/ticketing where they're meaningless. */}
          {cfg.showDietaryFilters &&
            dietaryFilterOpts.map((filter) => {
              const isActive = activeDietary.includes(filter.value);
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => {
                    const next = isActive
                      ? activeDietary.filter((tag) => tag !== filter.value)
                      : [...activeDietary, filter.value];
                    setActiveDietary(next);
                    setPage(1);
                    updateUrl({ dietary: next.length ? next.join(",") : undefined });
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    isActive
                      ? "border-brand-emphasis bg-brand-emphasis/10 text-brand-emphasis"
                      : "border-border text-muted-foreground hover:border-brand-emphasis hover:text-brand-emphasis",
                  )}
                >
                  {filter.icon}
                  <span>{filter.label}</span>
                </button>
              );
            })}
        </div>

        {/* Items grid — denser (4-up) for product-style retail/wholesale verticals,
            comfortable (3-up) for food/services where cards carry more detail. */}
        <div
          className={cn(
            cfg.productLayout === "compact"
              ? "grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4"
              : "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3",
          )}
        >
          {isPending && menuItems.length === 0 ? (
            Array.from({ length: 8 }, (_, i) =>
              cfg.productLayout === "compact" ? (
                <MenuItemCardSkeleton key={i} />
              ) : (
                <Skeleton key={i} className="h-24 w-full rounded-2xl" />
              ),
            )
          ) : itemsError && menuItems.length === 0 ? (
            <div className="col-span-full flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-6 text-center sm:rounded-3xl sm:p-8">
              <ShieldAlert className="size-8 text-muted-foreground" aria-hidden />
              <p className="text-xs text-muted-foreground sm:text-sm">
                We couldn&apos;t load the catalog. Please check your connection and try again.
              </p>
            </div>
          ) : menuItems.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-border bg-card p-6 text-center sm:rounded-3xl sm:p-8">
              <p className="text-xs text-muted-foreground sm:text-sm">
                No items match the current filters. Try clearing a filter or adjusting your search.
              </p>
            </div>
          ) : (
            menuItems.map((item, idx) =>
              cfg.productLayout === "compact" ? (
                <DiscoveryMenuItem
                  key={item.id}
                  item={item}
                  orgSlug={orgSlug}
                  onAddToCart={handleAddToCart}
                  cfg={cfg}
                  index={idx}
                />
              ) : (
                <MenuRow
                  key={item.id}
                  item={item}
                  orgSlug={orgSlug}
                  onAddToCart={handleAddToCart}
                  cfg={cfg}
                />
              ),
            )
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPending}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
              }}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages} ({total} items)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPending}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
      <AddToCartModal item={modalItem} onClose={() => setModalItem(null)} />
      {cfg.productLayout === "compact" && (
        <>
          <QuickViewModal />
          <CompareTray />
        </>
      )}
    </section>
  );
}
