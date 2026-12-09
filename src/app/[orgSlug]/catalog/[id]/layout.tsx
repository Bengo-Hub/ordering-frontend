/**
 * Search and share metadata for a product page (the page itself is a client component): title,
 * description, Open Graph picture, canonical address on the store's own domain when it has one,
 * and schema.org Product/Offer JSON-LD. Without the product (API down, unknown id) the store-level
 * metadata from the [orgSlug] layout stands.
 */

import type { Metadata } from "next";

import { jsonLdString, productJsonLd, storePath } from "@/lib/seo";
import { fetchSeoItem, fetchStoreProfile, storeBase } from "@/lib/seo-server";

type Params = Promise<{ orgSlug: string; id: string }>;

function shorten(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { orgSlug, id } = await params;
  const [item, store, base] = await Promise.all([
    fetchSeoItem(orgSlug, id),
    fetchStoreProfile(orgSlug),
    storeBase(orgSlug),
  ]);
  if (!item) return {};
  const url = storePath(base, `/catalog/${encodeURIComponent(item.id)}`);
  const priceText = `${item.currency} ${Math.round(item.price).toLocaleString("en-US")}`;
  const description = shorten(
    item.description ||
      `Buy ${item.name} for ${priceText}${store ? ` at ${store.name}` : ""}. Order online for delivery or pickup.`,
  );
  return {
    title: item.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title: item.name,
      description,
      url,
      ...(store ? { siteName: store.name } : {}),
      ...(item.images.length ? { images: item.images.slice(0, 4).map((u) => ({ url: u })) } : {}),
    },
    twitter: {
      card: item.images.length ? "summary_large_image" : "summary",
      title: item.name,
      description,
      ...(item.images[0] ? { images: [item.images[0]] } : {}),
    },
  };
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Params;
}) {
  const { orgSlug, id } = await params;
  const [item, store, base] = await Promise.all([
    fetchSeoItem(orgSlug, id),
    fetchStoreProfile(orgSlug),
    storeBase(orgSlug),
  ]);
  return (
    <>
      {item && (
        <script
          type="application/ld+json"
          // Built from the store's own catalogue; jsonLdString escapes "<".
          dangerouslySetInnerHTML={{
            __html: jsonLdString(
              productJsonLd({
                name: item.name,
                description: item.description,
                images: item.images,
                sku: item.id,
                brand: item.brand,
                price: item.price,
                currency: item.currency,
                inStock: item.availableQuantity == null ? undefined : item.availableQuantity > 0,
                url: storePath(base, `/catalog/${encodeURIComponent(item.id)}`),
                sellerName: store?.name,
              }),
            ),
          }}
        />
      )}
      {children}
    </>
  );
}
