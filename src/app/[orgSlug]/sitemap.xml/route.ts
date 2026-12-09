/**
 * /{slug}/sitemap.xml: one store's pages under its canonical base (its own domain when it has
 * one, else the platform host plus the slug).
 */

import { storeBase } from "@/lib/seo-server";
import { XML_HEADERS, storeSitemap } from "@/lib/sitemap-response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  if (!/^[a-z0-9-]+$/i.test(orgSlug)) return new Response("Not found", { status: 404 });
  const body = await storeSitemap(orgSlug, await storeBase(orgSlug));
  return new Response(body, { headers: XML_HEADERS });
}
