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
import { CompareTray } from "@/components/catalog/compare-tray";
import { FeaturedItemCard, type FeaturedItemProps } from "@/components/catalog/featured-item-card";
import { QuickViewModal } from "@/components/catalog/quick-view-modal";
import { toCardProps } from "@/components/home/home-helpers";
import { SiteShell } from "@/components/layout/site-shell";
import { OutletSection } from "@/components/outlet/outlet-section";
import { FlashSaleStrip } from "@/components/promo/flash-sale-strip";
import { BrandMarquee } from "@/components/storefront/brand-marquee";
import { HeroCarousel } from "@/components/storefront/hero-carousel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useBrands,
  useCategories,
  useCatalogItems,
  useFeaturedItems,
  useItemsByCategory,
  useOutlets,
} from "@/hooks/use-catalog";

import { useOrderingConfig } from "@/hooks/use-ordering-config";
import { usePromoBanners } from "@/hooks/use-promo-banners";
import { usePromoDeals } from "@/hooks/use-promo-deals";
import { useTopSellers } from "@/hooks/use-top-sellers";
import { buildCategoryTree } from "@/lib/category-tree";
import { resolveDealItems, type Deal } from "@/lib/api/promo-deals";
import { rankBestSellers } from "@/lib/api/top-sellers";
import { dealForItem, dealPricing } from "@/lib/deal-pricing";
import { deliveryFeeLabel } from "@/lib/delivery-fee";
import { buildHeroSlides } from "@/lib/hero-slides";
import { orgRoute } from "@/lib/routes";
import { useOrgSlug } from "@/providers/org-slug-provider";
import type { MenuItem } from "@/types/catalog";
import { useBrandConfig } from "@/hooks/use-brand";
import { CategoryCarousel } from "@/components/category/category-carousel";
import { RetailHeroAside } from "@/components/storefront/retail-hero-aside";
import { usePosOutlet } from "@/hooks/use-pos-outlet";
import { retailKind, retailKindLayout } from "@/lib/storefront-profile";
import { selectDeliveryPlace, useDiningModeStore } from "@/store/dining-mode";

/** Number of top-level categories to render a "Products by Category" row for — capped so the
 *  homepage doesn't grow unbounded on tenants with many categories. */
const MAX_CATEGORY_ROWS = 4;

/** A retail card for a product: the live deal (if any) applied, so every rail shows the same
 *  -% badge and was/now prices as the product page charges, plus the retail action rail. */
function itemToCardProps(
  item: MenuItem,
  orgSlug: string,
  useCase: string,
  deals: Deal[] | undefined,
): FeaturedItemProps {
  const deal = dealForItem(item, deals);
  const pricing = dealPricing(item.priceFrom ?? item.price, deal?.rule);
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    price: pricing.price,
    currency: item.currency ?? "KES",
    ...(item.image ? { image: item.image } : {}),
    outletId: item.outletId,
    outletName: item.outletName,
    category: item.category,
    useCase,
    href: orgRoute(orgSlug, `/catalog/${item.id}`),
    ...(pricing.originalPrice != null ? { originalPrice: pricing.originalPrice } : {}),
    ...(pricing.discountPercent != null ? { discountPercent: pricing.discountPercent } : {}),
    ...(deal?.isFlashSale ? { isFlashSale: true, dealEndsAt: deal.endAt } : {}),
    actions: true,
    isFavorite: item.isFavorite,
    hasVariants: item.hasVariants,
    variants: item.variants,
    modifierGroups: item.modifierGroups,
  };
}

function ProductGrid({ items }: { items: FeaturedItemProps[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
      {items.map((item) => (
        <FeaturedItemCard key={item.id} {...item} variant="grid" />
      ))}
    </div>
  );
}

/** One "Products by Category" row. Its items come from the page's single by-category request
 *  (useItemsByCategory). Renders nothing while the category has no items. */
function CategoryProductsRow({
  categoryId,
  categoryName,
  orgSlug,
  useCase,
  items,
  deals,
}: {
  categoryId: string;
  categoryName: string;
  orgSlug: string;
  useCase: string;
  /** This row's items, from the page's single by-category request. */
  items: MenuItem[];
  deals: Deal[] | undefined;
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
            {...itemToCardProps(item, orgSlug, useCase, deals)}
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
  const { data: featuredItems } = useFeaturedItems(orgSlug, undefined, 12);
  const { data: brands } = useBrands(orgSlug);
  const { data: brandConfig } = useBrandConfig();
  const { data: outletsPage, isLoading: outletsLoading } = useOutlets(
    orgSlug,
    { sort: "relevance" },
    1,
    50,
  );

  const categories = useMemo(() => categoriesData ?? [], [categoriesData]);
  const items = useMemo(() => itemsPage?.data ?? [], [itemsPage]);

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
      dealItems.map(({ item, deal }) => ({
        ...itemToCardProps(item, orgSlug, profile, [deal]),
        isFlashSale: deal.isFlashSale,
        dealEndsAt: deal.endAt,
      })),
    [dealItems, orgSlug, profile],
  );
  const maxDiscountPercent = useMemo(
    () => Math.max(0, ...flashSaleItems.map((i) => i.discountPercent ?? 0)) || undefined,
    [flashSaleItems],
  );
  const flashSaleEndsAt = useMemo(() => {
    const activeCountdowns = dealItems
      .filter(({ deal }) => deal.isFlashSale && deal.endAt)
      .map(({ deal }) => deal.endAt as string);
    return activeCountdowns.length > 0 ? activeCountdowns.sort()[0] : null;
  }, [dealItems]);

  // Top sellers: real units sold (trailing 90 days) only. Products without a sale are left out,
  // so the tab is hidden for a store with no sales history rather than filled with guesses.
  const topSellers: FeaturedItemProps[] = useMemo(() => {
    const sold = new Set(
      (topSellerSales ?? []).filter((r) => r.quantitySold > 0).map((r) => r.sku),
    );
    const ranked = rankBestSellers(items, topSellerSales ?? [], 12).filter(
      (i) => sold.has(i.id) || sold.has(i.inventoryId ?? ""),
    );
    return ranked.map((item) => itemToCardProps(item, orgSlug, profile, deals));
  }, [items, topSellerSales, orgSlug, profile, deals]);

  const newArrivalItems = useMemo(() => newArrivalsPage?.data ?? [], [newArrivalsPage]);
  const newArrivals: FeaturedItemProps[] = useMemo(
    () => newArrivalItems.map((item) => itemToCardProps(item, orgSlug, profile, deals)),
    [newArrivalItems, orgSlug, profile, deals],
  );
  const featured: FeaturedItemProps[] = useMemo(
    () => (featuredItems ?? []).map((item) => itemToCardProps(item, orgSlug, profile, deals)),
    [featuredItems, orgSlug, profile, deals],
  );
  // NEW / FEATURED / TOP SELLERS tabs, each only when it has products.
  const productTabs = [
    {
      key: "new",
      label: "New arrivals",
      items: newArrivals,
      seeAll: "/catalog?sort=newest",
      blurb: `Fresh ${copy.itemLabelPlural.toLowerCase()} just added`,
    },
    {
      key: "featured",
      label: "Featured",
      items: featured,
      seeAll: "/catalog",
      blurb: "Picked by the store",
    },
    {
      key: "top",
      label: "Top sellers",
      items: topSellers,
      seeAll: "/catalog?sort=best_selling",
      blurb: layout.topDealsSubtitle,
    },
  ].filter((t) => t.items.length > 0);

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

  // Hero slides: the store's promo banners first, then slides built from its own data
  // (catalogue size, categories, brands, deals, delivery, pickup), then generic shopping slides
  // to fill up (lib/hero-slides). Built once the banners have loaded, so a banner never pops in
  // ahead of a slide the customer is reading.
  const firstOutlet = outletsPage?.data?.[0];
  const place = useDiningModeStore(selectDeliveryPlace);
  const heroSlides = useMemo(() => {
    if (promoBanners == null) return [];
    const fee = firstOutlet?.deliveryFee ?? "";
    const delivers = fee !== "" && fee !== "not-deliverable" && fee !== "at-outlet";
    const productImages = [
      ...new Set(
        [...(featuredItems ?? []), ...newArrivalItems, ...items]
          .map((i) => i.image)
          .filter((src): src is string => !!src),
      ),
    ].slice(0, 3);
    return buildHeroSlides({
      orgSlug,
      itemLabelPlural: copy.itemLabelPlural,
      banners: promoBanners,
      productCount: itemsPage?.meta?.total,
      categories: buildCategoryTree(categories).map((c) => ({ id: c.id, name: c.name })),
      brands: brands ?? [],
      outlets: (outletsPage?.data ?? []).map((o) => ({ name: o.name, address: o.address })),
      productImages,
      dealsCount: dealItems.length,
      maxDiscountPercent,
      delivery: delivers
        ? { time: firstOutlet?.deliveryTime, feeLabel: deliveryFeeLabel(fee, place) }
        : undefined,
      pickup: supportedModes.includes("pickup"),
    });
  }, [
    promoBanners,
    firstOutlet,
    featuredItems,
    newArrivalItems,
    items,
    orgSlug,
    copy.itemLabelPlural,
    itemsPage?.meta?.total,
    categories,
    brands,
    outletsPage,
    dealItems.length,
    maxDiscountPercent,
    place,
    supportedModes,
  ]);

  const hasBrandLogos = (brands ?? []).some((b) => !!b.logoUrl);
  // Logo-less brands keep the simple initials row; brands with logos get the marquee instead.
  const brandsRow =
    brands != null && brands.length > 0 && !hasBrandLogos ? (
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
          <div className="h-60 min-w-0 sm:h-72 md:h-[440px]">
            {heroSlides.length > 0 ? (
              <HeroCarousel slides={heroSlides} label="Store highlights" />
            ) : (
              <div className="h-full animate-pulse rounded-3xl bg-muted" aria-hidden />
            )}
          </div>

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
          <BrandMarquee brands={brands} orgSlug={orgSlug} title={layout.brandsTitle} />
          {layout.brandsFirst && brandsRow}

          {/* Flash Sales — discount-driven, distinct from Top Deals below */}
          {flashSaleItems.length > 0 && (
            <FlashSaleStrip
              items={flashSaleItems}
              endsAt={flashSaleEndsAt}
              seeAllHref={orgRoute(orgSlug, "/catalog?filter=flash_sale")}
            />
          )}

          {/* New / Featured / Top sellers, one tab per feed that has products */}
          {productTabs.length === 1 && (
            <div>
              <div className="mb-3 flex items-center justify-between sm:mb-4">
                <div>
                  <h2 className="text-base font-bold text-foreground sm:text-xl">
                    {productTabs[0]!.label}
                  </h2>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    {productTabs[0]!.blurb}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
                  <Link href={orgRoute(orgSlug, productTabs[0]!.seeAll)}>See all</Link>
                </Button>
              </div>
              <ProductGrid items={productTabs[0]!.items} />
            </div>
          )}
          {productTabs.length > 1 && (
            <Tabs defaultValue={productTabs[0]!.key} data-testid="product-tabs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
                <TabsList aria-label={`Browse ${copy.itemLabelPlural.toLowerCase()}`}>
                  {productTabs.map((t) => (
                    <TabsTrigger key={t.key} value={t.key} className="px-3 sm:px-4">
                      {t.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              {productTabs.map((t) => (
                <TabsContent key={t.key} value={t.key}>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground sm:text-sm">{t.blurb}</p>
                    <Button variant="ghost" size="sm" className="h-9 text-primary" asChild>
                      <Link href={orgRoute(orgSlug, t.seeAll)}>See all</Link>
                    </Button>
                  </div>
                  <ProductGrid items={t.items} />
                </TabsContent>
              ))}
            </Tabs>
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
              deals={deals}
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
      <QuickViewModal />
      <CompareTray />
    </SiteShell>
  );
}
