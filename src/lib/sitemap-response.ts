/**
 * Sitemap bodies shared by the host-level /sitemap.xml (a store's own domain) and the per-store
 * /{slug}/sitemap.xml on the platform host. Both list the same pages under the store's canonical
 * base, so a store with its own domain is only ever listed with that domain's addresses.
 */

import { buildSitemapXml, storePath, type SitemapUrl } from "@/lib/seo";
import { fetchSitemapData } from "@/lib/seo-server";

export const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600",
};

export async function storeSitemap(slug: string, base: string): Promise<string> {
  const { items, categories } = await fetchSitemapData(slug);
  const urls: SitemapUrl[] = [
    { loc: storePath(base, "/"), changefreq: "daily", priority: 1 },
    { loc: storePath(base, "/catalog"), changefreq: "daily", priority: 0.9 },
    ...categories.map((id) => ({
      loc: storePath(base, `/catalog?category=${encodeURIComponent(id)}`),
      changefreq: "weekly" as const,
      priority: 0.7,
    })),
    ...items.map((id) => ({
      loc: storePath(base, `/catalog/${encodeURIComponent(id)}`),
      changefreq: "weekly" as const,
      priority: 0.6,
    })),
  ];
  return buildSitemapXml(urls);
}
