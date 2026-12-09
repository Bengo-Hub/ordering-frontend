/**
 * Store home. The view itself is client side (HomeSwitch picks the food, retail or services
 * layout); this server wrapper adds the canonical address and schema.org Organization and
 * WebSite (with site search) JSON-LD for search engines.
 */

import type { Metadata } from "next";

import { HomeSwitch } from "@/components/home/home-switch";
import { jsonLdString, organizationJsonLd, storePath, websiteJsonLd } from "@/lib/seo";
import { fetchStoreProfile, storeBase } from "@/lib/seo-server";

type Params = Promise<{ orgSlug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { orgSlug } = await params;
  const base = await storeBase(orgSlug);
  return { alternates: { canonical: storePath(base, "/") } };
}

export default async function HomePage({ params }: { params: Params }) {
  const { orgSlug } = await params;
  const [store, base] = await Promise.all([fetchStoreProfile(orgSlug), storeBase(orgSlug)]);
  const url = storePath(base, "/");
  return (
    <>
      {store && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdString([
              organizationJsonLd({
                name: store.name,
                url,
                logo: store.logoUrl,
                phone: store.phone,
                email: store.email,
              }),
              websiteJsonLd({ name: store.name, url: base }),
            ]),
          }}
        />
      )}
      <HomeSwitch />
    </>
  );
}
