/**
 * /sitemap.xml for every host this app serves. On a store's own domain it lists that store's
 * pages with clean addresses; on the platform host it is an index of each marketplace store's
 * /{slug}/sitemap.xml (stores with their own domain are listed there, not here).
 */

import { canonicalBase } from "@/lib/seo";
import { fetchMarketplaceSlugs, requestHost, tenantForHost } from "@/lib/seo-server";
import { XML_HEADERS, storeSitemap } from "@/lib/sitemap-response";
import { HOSTNAME_SLUG_MAP } from "@/lib/tenant-domains";

export const dynamic = "force-dynamic";

function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET() {
  const host = await requestHost();
  const slug = await tenantForHost(host);
  if (slug) {
    const body = await storeSitemap(slug, canonicalBase(slug, host, { tenantHost: true }));
    return new Response(body, { headers: XML_HEADERS });
  }

  const ownDomain = new Set(Object.values(HOSTNAME_SLUG_MAP));
  const slugs = (await fetchMarketplaceSlugs()).filter((s) => !ownDomain.has(s));
  const scheme = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
  const entries = slugs
    .map(
      (s) => `  <sitemap><loc>${xmlEscape(`${scheme}://${host}/${s}/sitemap.xml`)}</loc></sitemap>`,
    )
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`;
  return new Response(body, { headers: XML_HEADERS });
}
