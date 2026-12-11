/**
 * /{slug}/merchant-feed.xml (and /merchant-feed.xml on a store's own domain, which the proxy
 * rewrites here): the store's Google Merchant Center product feed, built from the live catalogue
 * so prices and stock match the shop. The store owner adds this address in Merchant Center.
 */

import { buildMerchantFeedXml, storePath } from "@/lib/seo";
import { fetchFeedItems, fetchStoreProfile, storeBase } from "@/lib/seo-server";
import { XML_HEADERS } from "@/lib/sitemap-response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  if (!/^[a-z0-9-]+$/i.test(orgSlug)) return new Response("Not found", { status: 404 });
  const [base, profile, items] = await Promise.all([
    storeBase(orgSlug),
    fetchStoreProfile(orgSlug),
    fetchFeedItems(orgSlug),
  ]);
  const body = buildMerchantFeedXml(
    { title: profile?.name || orgSlug, link: storePath(base, "/") },
    items.map((it) => ({
      id: it.id,
      name: it.name,
      description: it.description,
      url: storePath(base, `/catalog/${encodeURIComponent(it.id)}`),
      images: it.images,
      price: it.price,
      currency: it.currency,
      brand: it.brand,
      category: it.category,
      availableQuantity: it.availableQuantity,
    })),
  );
  return new Response(body, { headers: XML_HEADERS });
}
