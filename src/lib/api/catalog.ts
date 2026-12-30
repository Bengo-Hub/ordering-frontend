/**
 * Catalog API Client
 * Functions for fetching catalog items, categories, and outlets from the backend
 */

import { getMediaUrl, resolveCategoryIcon } from "@/lib/utils";
import type {
  CatalogFacets,
  CatalogVariant,
  MenuCategory,
  MenuFilters,
  MenuItem,
  Outlet,
  OutletFilters,
  PaginatedResponse,
} from "@/types/catalog";
import { api } from "./base";

/** Backend list response (data, total, limit, page). */
interface BackendListResponse<T> {
  data: T[];
  total: number;
  limit: number;
  page: number;
  facets?: CatalogFacets;
}

function toPaginated<T>(r: BackendListResponse<T>): PaginatedResponse<T> {
  const totalPages = r.limit > 0 ? Math.ceil(r.total / r.limit) : 0;
  return {
    data: r.data,
    meta: { page: r.page, limit: r.limit, total: r.total, totalPages },
    ...(r.facets ? { facets: r.facets } : {}),
  };
}

/** Sort keys ordering-backend applies across the whole catalogue (catalog/listing.go). */
const SERVER_SORTS = new Set(["newest", "price_asc", "price_desc", "name"]);

/** Backend variant shape on a merged catalog item. */
interface BackendVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  attributes?: Record<string, string>;
  barcode?: string;
  isActive?: boolean;
  onHand?: number;
  imageUrl?: string;
}

/** Backend public catalog item shape (basePrice, imageUrl, categoryId, categoryName). */
interface BackendMenuItem {
  id?: string;
  sku: string;
  inventoryId?: string;
  name: string;
  description?: string;
  basePrice: number;
  currency: string;
  categoryId: string;
  categoryName?: string;
  imageUrl?: string;
  imageUrls?: string[];
  leadTimeMinutes?: number;
  manufacturer?: string;
  model?: string;
  condition?: string;
  brandId?: string;
  brandName?: string;
  availableQuantity?: number;
  hasVariants?: boolean;
  variants?: BackendVariant[];
  priceFrom?: number;
  priceTo?: number;
  dietaryTags?: unknown[];
  isFavorite?: boolean;
  modifierGroups?: {
    id: string;
    name: string;
    kind?: string;
    kind_label?: string;
    line_label?: string;
    is_required?: boolean;
    min_selections?: number;
    max_selections?: number;
    options?: {
      id: string;
      name: string;
      price_adjustment?: number;
      is_default?: boolean;
    }[];
  }[];
}

function backendItemToMenuItem(b: BackendMenuItem, outletId = "", outletName = ""): MenuItem {
  const images = (b.imageUrls ?? [])
    .map((url) => getMediaUrl(url))
    .filter((url): url is string => !!url);
  // Only surface active variants to the storefront.
  const variants: CatalogVariant[] = (b.variants ?? [])
    .filter((v) => v.isActive !== false)
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      price: v.price,
      attributes: v.attributes ?? {},
      ...(v.barcode ? { barcode: v.barcode } : {}),
      isActive: v.isActive ?? true,
      ...(v.onHand != null ? { onHand: v.onHand } : {}),
      ...(v.imageUrl ? { imageUrl: getMediaUrl(v.imageUrl) ?? v.imageUrl } : {}),
    }));
  const hasVariants = b.hasVariants ?? variants.length > 0;
  return {
    id: b.sku || b.id || b.inventoryId || "",
    ...(b.inventoryId ? { inventoryId: b.inventoryId } : {}),
    name: b.name,
    description: b.description ?? "",
    price: b.basePrice,
    currency: b.currency,
    category: b.categoryName ?? "",
    categoryId: b.categoryId,
    image: getMediaUrl(b.imageUrl),
    ...(images.length > 0 ? { images } : {}),
    outletId,
    outletName,
    available: true,
    dietary: [],
    isFavorite: !!b.isFavorite,
    ...(b.manufacturer ? { manufacturer: b.manufacturer } : {}),
    ...(b.model ? { model: b.model } : {}),
    ...(b.condition ? { condition: b.condition } : {}),
    ...(b.brandId ? { brandId: b.brandId } : {}),
    ...(b.brandName ? { brandName: b.brandName } : {}),
    ...(b.availableQuantity != null ? { availableQuantity: b.availableQuantity } : {}),
    hasVariants,
    ...(variants.length > 0 ? { variants } : {}),
    ...(b.priceFrom != null ? { priceFrom: b.priceFrom } : {}),
    ...(b.priceTo != null ? { priceTo: b.priceTo } : {}),
    ...(b.modifierGroups
      ? {
          modifierGroups: b.modifierGroups.map((g) => ({
            id: g.id,
            name: g.name,
            ...(g.kind ? { kind: g.kind } : {}),
            ...(g.kind_label ? { kindLabel: g.kind_label } : {}),
            ...(g.line_label ? { lineLabel: g.line_label } : {}),
            isRequired: g.is_required ?? false,
            minSelections: g.min_selections ?? 0,
            maxSelections: g.max_selections ?? 1,
            options: (g.options ?? []).map((o) => ({
              id: o.id,
              name: o.name,
              priceAdjustment: o.price_adjustment ?? 0,
              isDefault: o.is_default ?? false,
            })),
          })),
        }
      : {}),
  };
}

// =============================================================================
// CATALOG ITEMS API (tenant-scoped: path = {tenantSlug}/catalog/...)
// =============================================================================

export async function fetchMenuItems(
  tenantSlug: string,
  filters?: MenuFilters,
  page = 1,
  limit = 20,
  signal?: AbortSignal,
): Promise<PaginatedResponse<MenuItem>> {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  // Include variants so cards know whether a product needs variant selection.
  params.set("include", "variants");
  if (filters?.category) params.set("category_id", filters.category);
  if (filters?.search) params.set("search", filters.search ?? "");
  if (filters?.dietary?.length) params.set("dietary", filters.dietary.join(","));
  if (filters?.minPrice !== undefined) params.set("min_price", String(filters.minPrice));
  if (filters?.maxPrice !== undefined) params.set("max_price", String(filters.maxPrice));
  if (filters?.withFacets) params.set("facets", "1");
  const attrs = Object.entries(filters?.attrs ?? {}).filter(([, v]) => v);
  if (attrs.length > 0) params.set("attrs", attrs.map(([k, v]) => `${k}:${v}`).join(","));
  if (filters?.featured !== undefined) params.set("featured", String(filters.featured));
  if (filters?.outletId) params.set("outlet_id", filters.outletId);
  if (filters?.favoriteOnly) params.set("favorite", "true");
  if (filters?.brandId) params.set("brand_id", filters.brandId);
  // best_selling is ranked client-side from pos sales (see catalog-discovery.tsx) and never
  // reaches the backend as an unrecognised ?sort= value.
  if (filters?.sort && SERVER_SORTS.has(filters.sort)) params.set("sort", filters.sort);

  // The signal cancels this request when a newer search or filter replaces it.
  const res = await api.get<BackendListResponse<BackendMenuItem>>(
    `${tenantSlug}/catalog/items?${params.toString()}`,
    signal ? { signal } : {},
  );
  const outletId = filters?.outletId ?? "";
  const outletName = "";
  const data: MenuItem[] = res.data.data.map((b: BackendMenuItem) =>
    backendItemToMenuItem(b, outletId, outletName),
  );
  return toPaginated({ ...res.data, data });
}

/** A few items for each of several categories in one request (the home page's category rows). */
export async function fetchItemsByCategory(
  tenantSlug: string,
  categoryIds: string[],
  perCategory = 8,
): Promise<Record<string, MenuItem[]>> {
  const params = new URLSearchParams({
    category_ids: categoryIds.join(","),
    limit: String(perCategory),
    include: "variants",
  });
  const res = await api.get<{ data: Record<string, BackendMenuItem[]> }>(
    `${tenantSlug}/catalog/items/by-category?${params.toString()}`,
  );
  const out: Record<string, MenuItem[]> = {};
  for (const [id, items] of Object.entries(res.data.data ?? {})) {
    out[id] = items.map((b) => backendItemToMenuItem(b));
  }
  return out;
}

export async function fetchMenuItem(
  tenantSlug: string,
  id: string,
  outletId = "",
  outletName = "",
): Promise<MenuItem> {
  const response = await api.get<BackendMenuItem>(
    `${tenantSlug}/catalog/items/${id}?include=variants`,
  );
  return backendItemToMenuItem(response.data, outletId, outletName);
}

export async function fetchFeaturedItems(
  tenantSlug: string,
  outletId?: string,
  limit = 10,
): Promise<MenuItem[]> {
  const pag = await fetchMenuItems(
    tenantSlug,
    { featured: true, ...(outletId ? { outletId } : {}) },
    1,
    limit,
  );
  return pag.data;
}

/** Backend catalog category shape (imageUrl). */
interface BackendMenuCategory {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  icon?: string;
  itemCount: number;
  /** Parent→children tree fields (see ordering-backend catalog.InventoryCategory). */
  parentId?: string | null;
  parentName?: string;
  depth?: number;
  path?: string;
  sortOrder?: number;
}

export async function fetchCategories(
  tenantSlug: string,
  outletId?: string,
  useCase?: string,
): Promise<MenuCategory[]> {
  // use_case lets the backend drop categories that don't belong to this outlet's
  // vertical (e.g. food categories never appear on a hardware storefront).
  const qs = new URLSearchParams();
  if (outletId) qs.set("outlet_id", outletId);
  if (useCase) qs.set("use_case", useCase);
  const params = qs.toString() ? `?${qs.toString()}` : "";
  const response = await api.get<BackendMenuCategory[]>(
    `${tenantSlug}/catalog/categories${params}`,
  );
  return response.data.map((cat) => {
    const { emoji, image } = resolveCategoryIcon(cat.icon, cat.imageUrl, cat.name);
    return {
      id: cat.id,
      name: cat.name,
      description: cat.description ?? "",
      image: image ?? "",
      ...(emoji ? { emoji } : {}),
      sortOrder: cat.sortOrder ?? 0,
      itemCount: cat.itemCount,
      parentId: cat.parentId ?? null,
      ...(cat.parentName ? { parentName: cat.parentName } : {}),
      depth: cat.depth ?? 0,
      ...(cat.path ? { path: cat.path } : {}),
    };
  });
}

// =============================================================================
// OUTLETS API (GET /outlets returns list for tenant)
// =============================================================================

/** Backend outlet response — now returns full outlet data. */
interface BackendOutlet {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  address?: string;
  phone?: string;
  email?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  openingHours?: Record<string, unknown>;
  imageUrl?: string;
  status?: string;
  useCase?: string;
  isOpen?: boolean;
  is_open?: boolean;
  bookingDepositPercent?: number;
  // Discovery listing fields (ordering-backend OutletWithMeta). Delivery details come
  // from the logistics quote for the customer's pin, or the cheapest area fee without one.
  image_url?: string;
  average_rating?: number;
  total_ratings?: number;
  delivery_fee?: number;
  estimated_time_minutes?: number;
  distance_km?: number;
  deliverable?: boolean;
  /** The shopper's pin is at this outlet (pickup at the counter, not a refusal). */
  at_outlet?: boolean;
  // The discovery listing sends these in snake_case (outlet_discovery.go); reading only the
  // camelCase useCase lost every listing's vertical and offer badge.
  use_case?: string;
  has_offers?: boolean;
  promo_badge?: string;
  promo_text?: string;
}

/** Card label for the listing fee: "free", a number, "from N", "not-deliverable" or "at-outlet". */
export function listingDeliveryFee(
  o: Pick<BackendOutlet, "delivery_fee" | "deliverable" | "at_outlet">,
): string {
  if (o.at_outlet) return "at-outlet";
  if (o.deliverable === false) return "not-deliverable";
  if (o.delivery_fee == null) return "";
  const fee = Math.round(o.delivery_fee);
  if (o.deliverable === undefined) return fee === 0 ? "free-nearby" : `from ${fee}`;
  return fee === 0 ? "free" : String(fee);
}

function backendOutletToOutlet(o: BackendOutlet): Outlet {
  return {
    id: o.id,
    name: o.name,
    description: o.description ?? "",
    address: o.address ?? "",
    latitude: o.latitude ?? 0,
    longitude: o.longitude ?? 0,
    phone: o.phone ?? "",
    email: o.email ?? "",
    image: getMediaUrl(o.imageUrl ?? o.image_url),
    isOpen: o.isOpen ?? o.is_open ?? o.status === "active",
    // No vertical fallback here — this module has no tenant context to guess
    // from. Defaulting to "food" previously forced every outlet with a
    // missing/unsynced use_case to render hospitality iconography (fork+knife)
    // regardless of its real business type. Callers with tenant context
    // (e.g. the homepage) should fall back to the tenant's own resolved
    // use_case instead of a hardcoded vertical.
    businessType: ((o.useCase ?? o.use_case) as Outlet["businessType"] | undefined) ?? undefined,
    ...(o.has_offers ? { offerBadge: o.promo_badge || o.promo_text || "Offer" } : {}),
    // Per-outlet booking deposit % (drives the deposit-at-checkout breakdown for
    // ticket/appointment carts). Absent/undefined → treated as 0 (pay in full).
    ...(o.bookingDepositPercent != null ? { bookingDepositPercent: o.bookingDepositPercent } : {}),
    rating: o.average_rating ?? 0,
    reviewCount: o.total_ratings ?? 0,
    deliveryTime: o.estimated_time_minutes ? String(o.estimated_time_minutes) : "",
    deliveryFee: listingDeliveryFee(o),
    ...(o.distance_km ? { distance: `${o.distance_km.toFixed(1)} km` } : {}),
    ...(o.deliverable !== undefined ? { deliverable: o.deliverable } : {}),
    cuisines: [],
  };
}

export async function fetchOutlets(
  tenantSlug: string,
  filters?: OutletFilters,
  page = 1,
  limit = 20,
): Promise<PaginatedResponse<Outlet>> {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));

  // Pass all supported filter params to the backend
  if (filters?.search) params.set("q", filters.search);
  if (filters?.minRating != null) params.set("min_rating", String(filters.minRating));
  if (filters?.maxDeliveryFee != null)
    params.set("max_delivery_fee", String(filters.maxDeliveryFee));
  if (filters?.maxDeliveryTime != null)
    params.set("max_delivery_time", String(filters.maxDeliveryTime));
  if (filters?.sort) params.set("sort", filters.sort);
  if (filters?.offers) params.set("offers", "true");
  if (filters?.pickup) params.set("pickup", "true");
  if (filters?.scheduled) params.set("scheduled", "true");
  if (filters?.category) params.set("category", filters.category);
  if (filters?.cuisines?.length) params.set("cuisines", filters.cuisines.join(","));
  if (filters?.isOpen != null) params.set("is_open", String(filters.isOpen));
  if (filters?.businessType) params.set("business_type", filters.businessType);
  if (filters?.lat != null) params.set("lat", String(filters.lat));
  if (filters?.lng != null) params.set("lng", String(filters.lng));
  if (filters?.maxDistance != null) params.set("max_distance", String(filters.maxDistance));

  const response = await api.get<BackendListResponse<BackendOutlet>>(
    `${tenantSlug}/outlets?${params.toString()}`,
  );
  const asOutlets: Outlet[] = (response.data.data ?? []).map(backendOutletToOutlet);
  return toPaginated({ ...response.data, data: asOutlets });
}

export async function fetchOutlet(tenantSlug: string, id: string): Promise<Outlet> {
  const response = await api.get<BackendOutlet>(`${tenantSlug}/outlets/${id}`);
  return backendOutletToOutlet(response.data);
}

export async function fetchOutletMenu(
  tenantSlug: string,
  outletId: string,
  filters?: MenuFilters,
  page = 1,
  limit = 50,
): Promise<PaginatedResponse<MenuItem>> {
  return fetchMenuItems(tenantSlug, { ...filters, outletId }, page, limit);
}

// =============================================================================
// BRANDS API (GET /catalog/brands — already built end-to-end on the backend, previously
// unconsumed by any frontend view)
// =============================================================================

export interface CatalogBrand {
  id: string;
  name: string;
  code?: string;
  logoUrl?: string;
  sortOrder: number;
}

interface BackendBrand {
  id: string;
  name: string;
  code?: string;
  logoUrl?: string;
  isActive: boolean;
  sortOrder: number;
}

export async function fetchBrands(tenantSlug: string): Promise<CatalogBrand[]> {
  const response = await api.get<BackendBrand[]>(`${tenantSlug}/catalog/brands`);
  return (response.data ?? [])
    .filter((b) => b.isActive)
    .map((b) => {
      const logoUrl = getMediaUrl(b.logoUrl);
      return {
        id: b.id,
        name: b.name,
        ...(b.code ? { code: b.code } : {}),
        ...(logoUrl ? { logoUrl } : {}),
        sortOrder: b.sortOrder ?? 0,
      };
    });
}

export async function toggleFavorite(
  tenantSlug: string,
  itemId: string,
): Promise<{ isFavorite: boolean }> {
  const response = await api.post<{ isFavorite: boolean }>(
    `${tenantSlug}/catalog/items/${itemId}/favorite`,
    {},
  );
  return response.data;
}
