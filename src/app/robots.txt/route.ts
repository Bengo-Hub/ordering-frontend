/** /robots.txt for every host: the store and catalogue open, accounts and checkout closed, and
 *  the sitemap on the same host (a store's own domain or the platform host). */

import { buildRobotsTxt } from "@/lib/seo";
import { requestHost } from "@/lib/seo-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const host = (await requestHost()) || "ordering.codevertexafrica.com";
  const scheme = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
  return new Response(buildRobotsTxt(`${scheme}://${host}`), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
