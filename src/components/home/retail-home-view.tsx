"use client";
/**
 * RetailHomeView — the retail/pharmacy/wholesale homepage. Unlike FoodHomeView
 * (Uber-Eats-shaped, outlet-ranking sections), this leads with browsing the
 * catalog: a "Shop by Category" sidebar, a hero banner, Flash Sales, Top Deals
 * (real best-sellers), New Arrivals, Products by Category, Top Brands, then a
 * plain store grid. No fork-and-knife outlet leaderboards ("Most reviewed" /
 * "Top 10 local spots") — those read as food-delivery concepts that don't fit
 * a hardware/general-goods storefront.
 */

import { Headset, MapPin, PackageSearch, RotateCcw, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MediaImage } from "@bengo-hub/shared-ui-lib/media";

import { CategorySidebar } from "@/components/category/category-sidebar";
import { FeaturedItemCard, type FeaturedItemProps } from "@/components/catalog/featured-item-card";
import { toCardProps } from "@/components/home/home-helpers";
import { SiteShell } from "@/components/layout/site-shell";
import { OutletSection } from "@/components/outlet/outlet-section";
import { FlashSaleStrip } from "@/components/promo/flash-sale-strip";
import { PromoBannerCarousel, type PromoBanner } from "@/components/promo/promo-banner-carousel";
import { Button } from "@/components/ui/button";
import {
  useBrands,
  useCategories,
  useCatalogItems,
  useItemsByCategory,
  useOutlets,
} from "@/hooks/use-catalog";

import { useOrderingConfig } from "@/hooks/use-ordering-config";
import { usePromoBanners } from "@/hooks/use-promo-banners";
import { usePromoDeals } from "@/hooks/use-promo-deals";
import { useTopSellers } from "@/hooks/use-top-sellers";
import { buildCategoryTree } from "@/lib/category-tree";
import { applyDeal, dealBadge, resolveDealItems } from "@/lib/api/promo-deals";
import { rankBestSellers } from "@/lib/api/top-sellers";
import { orgRoute } from "@/lib/routes";
import { useOrgSlug } from "@/providers/org-slug-provider";
import type { MenuItem } from "@/types/catalog";
import { useBrandConfig } from "@/hooks/use-brand";
import { CategoryCarousel } from "@/components/category/category-carousel";
import { RetailHeroAside } from "@/components/storefront/retail-hero-aside";
import { usePosOutlet } from "@/hooks/use-pos-outlet";
import { retailKind, retailKindLayout } from "@/lib/storefront-profile";
import { useDiningModeStore } from "@/store/dining-mode";

/** Number of top-level categories to render a "Products by Category" row for — capped so the
 *  homepage doesn't grow unbounded on tenants with many categories. */
const MAX_CATEGORY_ROWS = 4;

function itemToCardProps(item: MenuItem, orgSlug: string, useCase: string): FeaturedItemProps {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    price: item.price,
    currency: item.currency ?? "KES",
    ...(item.image ? { image: item.image } : {}),
    outletId: item.outletId,
    outletName: item.outletName,
    category: item.category,
    useCase,
    href: orgRoute(orgSlug, `/catalog/${item.id}`),
  };
}

/** One "Products by Category" row. Its items come from the page's single by-category request
 *  (useItemsByCategory). Renders nothing while the category has no items. */
function CategoryProductsRow({
  categoryId,
  categoryName,
  orgSlug,
  useCase,
  items,
}: {
  categoryId: string;
  categoryName: string;
  orgSlug: string;
  useCase: string;
  /** This row's items, from the page's single by-category request. */
  items: MenuItem[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center justify-between sm:mb-4">
        <h2 className="text-base font-bold text-foreground sm:text-xl">{categoryName}</h2>
        <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
          <Link href={orgRoute(orgSlug, `/catalog?category=${categoryId}`)}>See all</Link>
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
        {items.map((item) => (
          <FeaturedItemCard
            key={item.id}
            {...itemToCardProps(item, orgSlug, useCase)}
            variant="grid"
          />
        ))}
      </div>
    </div>
  );
}

export function RetailHomeView() {
  const orgSlug = useOrgSlug();
  const router = useRouter();
  const { profile, useCase: effectiveUseCase, copy } = useOrderingConfig();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  const { data: categoriesData } = useCategories(orgSlug, undefined, effectiveUseCase);
  const { data: itemsPage } = useCatalogItems(orgSlug, {}, 1, 60);
  const { data: newArrivalsPage } = useCatalogItems(orgSlug, { sort: "newest" }, 1, 8);
  const { data: promoBanners } = usePromoBanners(effectiveUseCase);
  const { data: deals } = usePromoDeals();
  const { data: topSellerSales } = useTopSellers();
  const { data: brands } = useBrands(orgSlug);
  const { data: brandConfig } = useBrandConfig();
  const { data: outletsPage, isLoading: outletsLoading } = useOutlets(
    orgSlug,
    { sort: "relevance" },
    1,
    50,
  );

  const categories = categoriesData ?? [];
  const items = itemsPage?.data ?? [];

  // The kind of shop (beauty, auto parts, electronics ...) from its own category names; it sets
  // the section order and copy, never new claims.
  const layout = useMemo(
    () =>
      retailKindLayout(
        retailKind(categories.map((c) => c.name)),
        copy.itemLabelPlural.toLowerCase(),
      ),
    [categories, copy.itemLabelPlural],
  );
  const posOutlet = usePosOutlet(orgSlug, undefined);
  const supportedModes = useDiningModeStore((s) => s.supportedModes);
  // Badges state only what this store really offers.
  const trustBadges = [
    { icon: ShieldCheck, label: "Pay with M-Pesa" },
    { icon: PackageSearch, label: "Track every order" },
    ...(supportedModes.includes("pickup") ? [{ icon: Store, label: "Pick up in store" }] : []),
    ...(posOutlet?.returnWindowDays
      ? [{ icon: RotateCcw, label: `Returns within ${posOutlet.returnWindowDays} days` }]
      : []),
    ...(brandConfig?.supportPhone
      ? [{ icon: Headset, label: `Call ${brandConfig.supportPhone}` }]
      : []),
  ].slice(0, 4);

  // Flash Sales: discount-driven (per the explicit spec, falls back to any item with a
  // discount price set when no promo is flagged is_flash_sale — resolveDealItems already
  // produces exactly this shape for non-flash-sale discounts too, nothing extra to build).
  const dealItems = useMemo(
    () => resolveDealItems(items, deals ?? []).slice(0, 12),
    [items, deals],
  );
  const flashSaleItems: FeaturedItemProps[] = useMemo(
    () =>
      dealItems.map(({ item, deal }) => {
        const discounted = applyDeal(item.price, deal.rule);
        const badge = dealBadge(deal.rule);
        const percentOff =
          badge && deal.rule?.discountType === "percentage" ? deal.rule.discountValue : undefined;
        return {
          id: item.id,
          name: item.name,
          description: item.description,
          price: discounted,
          currency: item.currency ?? "KES",
          ...(item.image ? { image: item.image } : {}),
          outletId: item.outletId,
          outletName: item.outletName,
          category: item.category,
          useCase: profile,
          href: orgRoute(orgSlug, `/catalog/${item.id}`),
          ...(percentOff != null ? { discountPercent: percentOff } : {}),
          originalPrice: item.price,
          isFlashSale: deal.isFlashSale,
          dealEndsAt: deal.endAt,
        };
      }),
    [dealItems, orgSlug, profile],
  );
  const flashSaleEndsAt = useMemo(() => {
    const activeCountdowns = dealItems
      .filter(({ deal }) => deal.isFlashSale && deal.endAt)
      .map(({ deal }) => deal.endAt as string);
    return activeCountdowns.length > 0 ? activeCountdowns.sort()[0] : null;
  }, [dealItems]);

  // Top Deals: real best-sellers (units sold, trailing 90 days), NOT discounts — matches the
  // reference, where these cards carry no discount badge. Falls back gracefully to whatever
  // items are loaded when no sales history exists yet (a new/low-volume catalog still fills
  // the section — see rankBestSellers' own doc comment).
  const topDeals: FeaturedItemProps[] = useMemo(() => {
    const ranked = rankBestSellers(items, topSellerSales ?? [], 8);
    return ranked.map((item) => itemToCardProps(item, orgSlug, profile));
  }, [items, topSellerSales, orgSlug, profile]);

  const newArrivalItems = newArrivalsPage?.data ?? [];
  const newArrivals: FeaturedItemProps[] = useMemo(
    () => newArrivalItems.map((item) => itemToCardProps(item, orgSlug, profile)),
    [newArrivalItems, orgSlug, profile],
  );

  // Products by Category: first few top-level categories that actually have items.
  const categoryRows = useMemo(
    () => buildCategoryTree(categories).slice(0, MAX_CATEGORY_ROWS),
    [categories],
  );
  // Every row's items in one request (each is the same listing as /catalog?category=<id>).
  const { data: rowItems } = useItemsByCategory(
    orgSlug,
    categoryRows.map((c) => c.id),
    8,
  );

  const handleFavoriteToggle = (id: string, isFavorite: boolean) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (isFavorite) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleCategoryChange = (id: string) => {
    setActiveCategory(id);
    if (id === "all") {
      router.push(orgRoute(orgSlug, "/catalog"));
    } else {
      router.push(orgRoute(orgSlug, `/catalog?category=${id}`));
    }
  };

  const storeOutlets = useMemo(
    () => (outletsPage?.data ?? []).map((o) => toCardProps(o, orgSlug, effectiveUseCase)),
    [outletsPage, orgSlug, effectiveUseCase],
  );
  // A single-outlet retail tenant (the common case) gains nothing from a "Browse Stores" grid
  // with exactly one card in it — that reads as broken, not as a feature. Multi-outlet chains
  // still get the section.
  const showBrowseStores = storeOutlets.length > 1;

  // Hero banner: always show something — a tenant with zero configured promo banners gets a
  // generic placeholder (never blank), a tenant with real banners gets exactly those (the
  // placeholder never mixes in alongside a real one). `promoBanners` is undefined while
  // loading; only fall back once the fetch has actually resolved to an empty array.
  const heroBanners: PromoBanner[] = useMemo(() => {
    if (promoBanners != null && promoBanners.length > 0) return promoBanners;
    if (promoBanners == null) return [];
    return [
      {
        id: "default-hero",
        title: copy.heroTitle,
        subtitle: copy.heroSubtitle,
        ctaText: "Shop Now",
        ctaLink: orgRoute(orgSlug, "/catalog"),
        useCase: effectiveUseCase,
      },
    ];
  }, [promoBanners, copy.heroTitle, copy.heroSubtitle, orgSlug, effectiveUseCase]);

  const brandsRow =
    brands != null && brands.length > 0 ? (
      <div>
        <h2 className="mb-3 text-base font-bold text-foreground sm:mb-4 sm:text-xl">
          {layout.brandsTitle}
        </h2>
        <div className="scrollbar-hide flex gap-3 overflow-x-auto pb-2 sm:gap-4">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              href={orgRoute(orgSlug, `/catalog?brand=${brand.id}`)}
              className="flex w-24 shrink-0 flex-col items-center gap-2 rounded-xl border border-border bg-card p-3 text-center transition hover:shadow-md sm:w-28"
            >
              <span className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-muted sm:size-16">
                {brand.logoUrl ? (
                  <MediaImage
                    src={brand.logoUrl}
                    alt={brand.name}
                    displayWidth={64}
                    fit="cover"
                    aspect={1}
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-bold text-muted-foreground">
                    {brand.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </span>
              <span className="line-clamp-1 text-xs font-medium text-foreground">{brand.name}</span>
            </Link>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-4 sm:py-6 lg:px-8">
        {/* Row 1 only: sidebar beside the hero banner. Everything else below spans the FULL
            width of this container (not indented by the sidebar column) — a sidebar tall enough
            to sit beside the entire page reads as broken once content below it runs on for
            several unrelated sections. */}
        <div className="grid gap-4 md:grid-cols-[240px_1fr] md:gap-6 lg:grid-cols-[240px_1fr_280px]">
          {/* Shop by Category: the left rail from tablet width up. Phones already get the same
              categories in the header's scrollable category bar, so the rail stays hidden there
              and the hero and products come first. */}
          {categories.length > 0 && (
            <aside className="hidden md:block md:h-[440px] md:overflow-y-auto md:overscroll-contain md:pr-1">
              <CategorySidebar
                categories={categories}
                activeCategory={activeCategory}
                onCategoryChange={handleCategoryChange}
                useCase={effectiveUseCase}
              />
            </aside>
          )}

          {/* Hero / marketing banner. The whole row has one fixed height from tablet width up:
              the category rail scrolls inside it, so a store with a long category list never
              stretches the banner and tiles. */}
          {heroBanners.length > 0 && (
            <div className="h-48 min-w-0 sm:h-56 md:h-[440px]">
              <PromoBannerCarousel banners={heroBanners} />
            </div>
          )}

          {/* Service tiles (Jumia's "Call or WhatsApp to order" column): beside the banner on
              wide screens, under it in two columns on tablets and phones. */}
          <div className="min-w-0 md:col-span-2 lg:col-span-1 lg:h-[440px] lg:overflow-y-auto [&>ul]:sm:grid-cols-2 [&>ul]:lg:grid-cols-1">
            <RetailHeroAside
              orgSlug={orgSlug}
              supportPhone={brandConfig?.supportPhone}
              outlet={outletsPage?.data?.[0]}
            />
          </div>
        </div>

        {/* Round category shortcuts on phones (the rail is hidden there), like Jumia's app. */}
        {categories.length > 0 && (
          <div className="mt-4 md:hidden">
            <CategoryCarousel
              categories={categories.map((c) => ({
                id: c.id,
                name: c.name,
                ...(c.emoji ? { emoji: c.emoji } : {}),
                ...(c.image ? { imageUrl: c.image } : {}),
              }))}
              activeCategory={activeCategory}
              onCategoryChange={handleCategoryChange}
              useCase={effectiveUseCase}
            />
          </div>
        )}

        {/* Full-width sections below the hero row */}
        <div className="mt-6 space-y-6">
          {layout.brandsFirst && brandsRow}

          {/* Flash Sales — discount-driven, distinct from Top Deals below */}
          {flashSaleItems.length > 0 && (
            <FlashSaleStrip
              items={flashSaleItems}
              endsAt={flashSaleEndsAt}
              seeAllHref={orgRoute(orgSlug, "/catalog?filter=flash_sale")}
            />
          )}

          {/* Top Deals — real best-sellers */}
          {topDeals.length > 0 && (
            <div>
              <div className="mb-3 flex items-center justify-between sm:mb-4">
                <div>
                  <h2 className="text-base font-bold text-foreground sm:text-xl">Top Deals</h2>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    {layout.topDealsSubtitle}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
                  <Link href={orgRoute(orgSlug, "/catalog?sort=best_selling")}>See all</Link>
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
                {topDeals.map((item) => (
                  <FeaturedItemCard key={item.id} {...item} variant="grid" />
                ))}
              </div>
            </div>
          )}

          {/* New Arrivals */}
          {newArrivals.length > 0 && (
            <div>
              <div className="mb-3 flex items-center justify-between sm:mb-4">
                <div>
                  <h2 className="text-base font-bold text-foreground sm:text-xl">New Arrivals</h2>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    Fresh {copy.itemLabelPlural.toLowerCase()} just added
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
                  <Link href={orgRoute(orgSlug, "/catalog?sort=newest")}>See all</Link>
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
                {newArrivals.map((item) => (
                  <FeaturedItemCard key={item.id} {...item} variant="grid" />
                ))}
              </div>
            </div>
          )}

          {/* Products by Category */}
          {categoryRows.map((cat) => (
            <CategoryProductsRow
              key={cat.id}
              categoryId={cat.id}
              categoryName={cat.name}
              orgSlug={orgSlug}
              useCase={profile}
              items={rowItems?.[cat.id] ?? []}
            />
          ))}

          {/* Shop by brand, here for general stores (first for parts, devices and beauty) */}
          {!layout.brandsFirst && brandsRow}
        </div>
      </div>

      {/* Browse stores — multi-outlet tenants only */}
      {showBrowseStores && (
        <OutletSection
          title={`Browse ${copy.outletLabelPlural}`}
          subtitle={`All ${copy.outletLabelPlural.toLowerCase()} on ${copy.brandSuffix}`}
          icon={<MapPin className="size-5" />}
          outlets={storeOutlets}
          isLoading={outletsLoading}
          variant="grid"
          favorites={favorites}
          onFavoriteToggle={handleFavoriteToggle}
          className="bg-muted/30"
        />
      )}

      {/* Trust badge strip */}
      <section className="border-t border-border py-8 sm:py-10">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-4 px-3 sm:grid-cols-4 sm:gap-6 sm:px-4 lg:px-8">
          {trustBadges.map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-foreground">
                <Icon className="size-5" />
              </span>
              <span className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-t border-border bg-muted/50 py-8 sm:py-12">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <h2 className="text-xl font-bold text-foreground sm:text-2xl">{copy.heroTitle}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{copy.heroSubtitle}</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button asChild size="lg" className="min-h-[48px] sm:px-8">
              <Link href={orgRoute(orgSlug, "/catalog")}>Browse Catalog</Link>
            </Button>
            <Button variant="outline" size="lg" asChild className="min-h-[48px] sm:px-8">
              <Link href={orgRoute(orgSlug, "/auth")}>Sign in</Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
