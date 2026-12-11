/**
 * Search-engine helpers for the storefront: the canonical address of a store (its own domain when
 * it has one, else the platform host plus its slug), sitemap and robots text, and schema.org
 * JSON-LD for products, the business and site search. Pure, so it is unit tested; the routes and
 * pages that fetch data live in app/.
 */

import { HOSTNAME_SLUG_MAP, normaliseHost } from "@/lib/tenant-domains";

/** The tenant's own domain from the fixed map, preferring the bare host over "www.". */
function mappedDomain(slug: string): string | undefined {
  const hosts = Object.entries(HOSTNAME_SLUG_MAP)
    .filter(([, s]) => s === slug)
    .map(([h]) => h)
    .sort((a, b) => Number(a.startsWith("www.")) - Number(b.startsWith("www.")));
  return hosts[0];
}

function scheme(host: string): string {
  return /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
}

/**
 * Where a store's pages canonically live: "https://alphachinamarket.co.ke" for a store with its
 * own domain, "https://ordering.codevertexafrica.com/urban-loft" otherwise. `tenantHost` marks a
 * request that arrived on a domain connected from the SSO Domains screen (resolved by the proxy).
 */
export function canonicalBase(
  slug: string,
  requestHost: string,
  opts: { tenantHost?: boolean } = {},
): string {
  const mapped = mappedDomain(slug);
  if (mapped) return `https://${mapped}`;
  const raw = (requestHost || "").trim().toLowerCase();
  const host = raw.includes(":") && !raw.startsWith("localhost") ? normaliseHost(raw) : raw;
  if (opts.tenantHost) return `${scheme(host)}://${host}`;
  return `${scheme(host)}://${host}/${slug}`;
}

/** A full URL for a store path ("/catalog/X") under a canonical base. */
export function storePath(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface SitemapUrl {
  loc: string;
  lastmod?: string | undefined;
  changefreq?: "daily" | "weekly" | "monthly" | undefined;
  priority?: number | undefined;
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(urls: SitemapUrl[]): string {
  const body = urls
    .map((u) => {
      const parts = [`<loc>${xmlEscape(u.loc)}</loc>`];
      if (u.lastmod) parts.push(`<lastmod>${xmlEscape(u.lastmod)}</lastmod>`);
      if (u.changefreq) parts.push(`<changefreq>${u.changefreq}</changefreq>`);
      if (u.priority != null) parts.push(`<priority>${u.priority.toFixed(1)}</priority>`);
      return `  <url>${parts.join("")}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** Pages with nothing to index (accounts, carts, staff tools), on either URL shape. */
const PRIVATE_PATHS = [
  "admin",
  "auth",
  "cart",
  "checkout",
  "customers",
  "dashboard",
  "orders",
  "platform",
  "profile",
  "track",
  "unauthorized",
  "compare",
];

export function buildRobotsTxt(origin: string): string {
  const lines = ["User-agent: *", "Allow: /", "Disallow: /api/", "Disallow: /_svc/"];
  for (const p of PRIVATE_PATHS) lines.push(`Disallow: /${p}`, `Disallow: /*/${p}`);
  lines.push("", `Sitemap: ${origin.replace(/\/+$/, "")}/sitemap.xml`, "");
  return lines.join("\n");
}

export interface ProductLdInput {
  name: string;
  description?: string | undefined;
  images?: string[] | undefined;
  sku?: string | undefined;
  brand?: string | undefined;
  price: number;
  currency: string;
  /** undefined when stock is not known. */
  inStock?: boolean | undefined;
  url: string;
  sellerName?: string | undefined;
}

export function productJsonLd(p: ProductLdInput): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.description ? { description: p.description } : {}),
    ...(p.images?.length ? { image: p.images } : {}),
    ...(p.sku ? { sku: p.sku } : {}),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    offers: {
      "@type": "Offer",
      price: String(Math.round(p.price * 100) / 100),
      priceCurrency: p.currency || "KES",
      url: p.url,
      ...(p.inStock == null
        ? {}
        : {
            availability: p.inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          }),
      ...(p.sellerName ? { seller: { "@type": "Organization", name: p.sellerName } } : {}),
    },
  };
}

export function organizationJsonLd(o: {
  name: string;
  url: string;
  logo?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: o.name,
    url: o.url,
    ...(o.logo ? { logo: o.logo } : {}),
    ...(o.phone || o.email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer service",
            ...(o.phone ? { telephone: o.phone } : {}),
            ...(o.email ? { email: o.email } : {}),
          },
        }
      : {}),
  };
}

export function websiteJsonLd(w: { name: string; url: string }): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: w.name,
    url: w.url,
    potentialAction: {
      "@type": "SearchAction",
      target: `${w.url.replace(/\/+$/, "")}/catalog?search={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/** JSON for a <script type="application/ld+json">, safe against "</script>" in shop data. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export interface FeedItemInput {
  id: string;
  name: string;
  description?: string | undefined;
  url: string;
  images: string[];
  price: number;
  currency: string;
  brand?: string | undefined;
  category?: string | undefined;
  /** undefined when stock is not known: listed as in stock, like the product page. */
  availableQuantity?: number | undefined;
}

/**
 * A Google Merchant Center product feed (RSS 2.0 with the g: namespace) for a store. Prices are
 * the live catalogue prices and availability follows branch stock, so Shopping ads and free
 * listings never show an item the store cannot supply.
 */
export function buildMerchantFeedXml(
  store: { title: string; link: string },
  items: FeedItemInput[],
): string {
  const tag = (name: string, value: string | undefined) =>
    value ? `<${name}>${xmlEscape(value)}</${name}>` : "";
  const entries = items
    .map((it) => {
      const [image, ...more] = it.images;
      const parts = [
        tag("g:id", it.id.slice(0, 50)),
        tag("g:title", it.name.slice(0, 150)),
        tag("g:description", (it.description || it.name).slice(0, 5000)),
        tag("g:link", it.url),
        tag("g:image_link", image),
        ...more.slice(0, 10).map((u) => tag("g:additional_image_link", u)),
        tag("g:price", `${(Math.round(it.price * 100) / 100).toFixed(2)} ${it.currency || "KES"}`),
        tag(
          "g:availability",
          it.availableQuantity != null && it.availableQuantity <= 0 ? "out_of_stock" : "in_stock",
        ),
        tag("g:condition", "new"),
        tag("g:brand", it.brand),
        it.brand ? "" : tag("g:identifier_exists", "no"),
        tag("g:product_type", it.category),
      ];
      return `    <item>${parts.join("")}</item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    ${tag("title", store.title)}\n    ${tag("link", store.link)}\n    ${tag("description", `Products from ${store.title}`)}\n${entries}\n  </channel>\n</rss>\n`;
}
