/**
 * Server-only data for search engines: which store a request host serves, the store's public
 * profile, one product, and the list of pages for a sitemap. Reads ordering-backend's public
 * endpoints directly (never the browser proxy) with short revalidation, and never throws: a
 * missing answer just means less metadata.
 */

import { headers } from "next/headers";

import { SERVICE_URLS, isTenantDomain } from "@/lib/service-urls";
import { canonicalBase } from "@/lib/seo";
import { normaliseHost, resolveTenantHost, slugForHost } from "@/lib/tenant-domains";

const ORDERING = SERVICE_URLS.ordering.replace(/\/+$/, "");
/** ordering-backend clamps list pages to 100. */
const PAGE = 100;
/** Most products a sitemap lists (50 pages); well under the 50,000 URL sitemap limit. */
const MAX_PAGES = 50;

/** Page metadata waits at most this long, so a slow API never holds a page back for long. */
const PAGE_TIMEOUT_MS = 2500;

async function getJSON<T>(
  path: string,
  revalidate = 300,
  timeoutMs = PAGE_TIMEOUT_MS,
): Promise<T | null> {
  try {
    const res = await fetch(`${ORDERING}/${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** The request's public host (the proxy keeps the browser's host in x-forwarded-host). */
export async function requestHost(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]!.trim().toLowerCase();
}

/** The store a host serves on its own domain, or undefined on the platform host. */
export async function tenantForHost(host: string): Promise<string | undefined> {
  const bare = normaliseHost(host);
  const fixed = slugForHost(bare);
  if (fixed) return fixed;
  if (!isTenantDomain(bare)) return undefined;
  return resolveTenantHost(bare, SERVICE_URLS.sso);
}

/** Canonical base for a store as seen from this request. */
export async function storeBase(slug: string): Promise<string> {
  const host = await requestHost();
  const tenantHost = (await tenantForHost(host)) === slug;
  return canonicalBase(slug, host, { tenantHost });
}

export interface StoreProfile {
  name: string;
  logoUrl?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  tagline?: string | undefined;
}

export async function fetchStoreProfile(slug: string): Promise<StoreProfile | null> {
  const c = await getJSON<{
    name?: string;
    short_name?: string;
    logo_url?: string;
    support_phone?: string;
    support_email?: string;
    tagline?: string;
  }>(`${encodeURIComponent(slug)}/config`, 1800);
  if (!c?.name) return null;
  return {
    name: c.short_name || c.name,
    logoUrl: c.logo_url || undefined,
    phone: c.support_phone || undefined,
    email: c.support_email || undefined,
    tagline: c.tagline || undefined,
  };
}

export interface SeoItem {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  images: string[];
  brand?: string | undefined;
  category?: string | undefined;
  availableQuantity?: number | undefined;
}

interface BackendSeoItem {
  sku?: string;
  id?: string;
  inventoryId?: string;
  name?: string;
  description?: string;
  basePrice?: number;
  priceFrom?: number;
  currency?: string;
  imageUrl?: string;
  imageUrls?: string[];
  brandName?: string;
  manufacturer?: string;
  categoryName?: string;
  availableQuantity?: number;
}

function toSeoItem(b: BackendSeoItem, fallbackId: string): SeoItem {
  const images = [...new Set([b.imageUrl, ...(b.imageUrls ?? [])].filter((u): u is string => !!u))];
  return {
    id: b.sku || b.id || b.inventoryId || fallbackId,
    name: b.name ?? "",
    description: b.description ?? "",
    price: b.priceFrom ?? b.basePrice ?? 0,
    currency: b.currency || "KES",
    images: images.filter((u) => /^https?:\/\//.test(u)),
    brand: b.brandName || b.manufacturer || undefined,
    category: b.categoryName || undefined,
    availableQuantity: b.availableQuantity,
  };
}

export async function fetchSeoItem(slug: string, id: string): Promise<SeoItem | null> {
  const b = await getJSON<BackendSeoItem>(
    `${encodeURIComponent(slug)}/catalog/items/${encodeURIComponent(id)}`,
  );
  if (!b?.name) return null;
  return toSeoItem(b, id);
}

/** Every catalogue row of a store, page by page, stopping at MAX_PAGES. */
async function fetchCatalogRows(slug: string): Promise<BackendSeoItem[]> {
  const s = encodeURIComponent(slug);
  const out: BackendSeoItem[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await getJSON<{ data?: BackendSeoItem[]; total?: number }>(
      `${s}/catalog/items?page=${page}&limit=${PAGE}`,
      3600,
      10000,
    );
    const rows = r?.data ?? [];
    out.push(...rows);
    if (rows.length < PAGE || out.length >= (r?.total ?? 0)) break;
  }
  return out;
}

/** Product ids and top-level category ids for a store's sitemap. */
export async function fetchSitemapData(
  slug: string,
): Promise<{ items: string[]; categories: string[] }> {
  const s = encodeURIComponent(slug);
  const items = (await fetchCatalogRows(slug))
    .map((b) => b.sku || b.id || b.inventoryId)
    .filter((id): id is string => !!id);
  const cats =
    (await getJSON<{ id: string; depth?: number }[]>(`${s}/catalog/categories`, 3600, 10000)) ?? [];
  return {
    items,
    categories: (Array.isArray(cats) ? cats : []).filter((c) => !c.depth).map((c) => c.id),
  };
}

/** Named, priced products with an id, for the Google Merchant feed. */
export async function fetchFeedItems(slug: string): Promise<SeoItem[]> {
  return (await fetchCatalogRows(slug))
    .filter((b) => b.name && (b.sku || b.id || b.inventoryId))
    .map((b) => toSeoItem(b, ""))
    .filter((it) => it.id && it.price > 0);
}

export async function fetchMarketplaceSlugs(): Promise<string[]> {
  const out: string[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await getJSON<{ data?: { slug?: string }[]; hasMore?: boolean }>(
      `marketplace/tenants?page=${page}&limit=${PAGE}`,
      3600,
      10000,
    );
    for (const t of r?.data ?? []) if (t.slug) out.push(t.slug);
    if (!r?.hasMore) break;
  }
  return out;
}
