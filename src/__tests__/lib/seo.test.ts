import { describe, expect, it } from "vitest";

import {
  buildMerchantFeedXml,
  buildRobotsTxt,
  buildSitemapXml,
  canonicalBase,
  organizationJsonLd,
  productJsonLd,
  storePath,
  websiteJsonLd,
} from "@/lib/seo";

describe("canonicalBase", () => {
  it("uses the tenant's own domain with clean paths", () => {
    expect(canonicalBase("alpha-china-market", "www.alphachinamarket.co.ke")).toBe(
      "https://alphachinamarket.co.ke",
    );
    // Even when the page is read on the platform host, the mapped domain is canonical.
    expect(canonicalBase("alpha-china-market", "ordering.codevertexafrica.com")).toBe(
      "https://alphachinamarket.co.ke",
    );
  });
  it("uses the request host for a connected domain served as that tenant", () => {
    expect(canonicalBase("shop", "shop.example.com", { tenantHost: true })).toBe(
      "https://shop.example.com",
    );
  });
  it("prefixes the slug on the platform host", () => {
    expect(canonicalBase("urban-loft", "ordering.codevertexafrica.com")).toBe(
      "https://ordering.codevertexafrica.com/urban-loft",
    );
  });
  it("keeps http for localhost", () => {
    expect(canonicalBase("urban-loft", "localhost:3000")).toBe("http://localhost:3000/urban-loft");
  });
});

describe("storePath", () => {
  it("joins a base and a path", () => {
    expect(storePath("https://a.co.ke", "/catalog/X")).toBe("https://a.co.ke/catalog/X");
    expect(storePath("https://a.co.ke", "/")).toBe("https://a.co.ke/");
  });
});

describe("buildSitemapXml", () => {
  it("lists every url and escapes XML", () => {
    const xml = buildSitemapXml([
      { loc: "https://a.co.ke/", changefreq: "daily", priority: 1 },
      { loc: "https://a.co.ke/catalog?category=a&b" },
    ]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<loc>https://a.co.ke/</loc>");
    expect(xml).toContain("<changefreq>daily</changefreq>");
    expect(xml).toContain("<priority>1.0</priority>");
    expect(xml).toContain("category=a&amp;b");
  });
});

describe("buildRobotsTxt", () => {
  it("allows the store, hides private pages and points to the sitemap", () => {
    const txt = buildRobotsTxt("https://a.co.ke");
    expect(txt).toContain("User-agent: *");
    expect(txt).toContain("Allow: /");
    expect(txt).toContain("Disallow: /*/checkout");
    expect(txt).toContain("Disallow: /checkout");
    expect(txt).toContain("Sitemap: https://a.co.ke/sitemap.xml");
  });
});

describe("JSON-LD", () => {
  it("describes a product with an offer", () => {
    const ld = productJsonLd({
      name: "Kettle",
      description: "Steel kettle",
      images: ["https://m/k.jpg"],
      sku: "ACM-1",
      brand: "Ramtons",
      price: 1200,
      currency: "KES",
      inStock: true,
      url: "https://a.co.ke/catalog/ACM-1",
      sellerName: "Alpha China Market",
    });
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Kettle",
      sku: "ACM-1",
      image: ["https://m/k.jpg"],
      brand: { "@type": "Brand", name: "Ramtons" },
      offers: {
        "@type": "Offer",
        price: "1200",
        priceCurrency: "KES",
        availability: "https://schema.org/InStock",
        url: "https://a.co.ke/catalog/ACM-1",
        seller: { "@type": "Organization", name: "Alpha China Market" },
      },
    });
  });
  it("omits unknown stock and brand", () => {
    const ld = productJsonLd({
      name: "Kettle",
      price: 10,
      currency: "KES",
      url: "u",
    }) as Record<string, unknown>;
    expect(ld.brand).toBeUndefined();
    expect((ld.offers as Record<string, unknown>).availability).toBeUndefined();
  });
  it("describes the organization and the site search", () => {
    expect(
      organizationJsonLd({ name: "Alpha", url: "https://a.co.ke", logo: "https://m/l.png" }),
    ).toMatchObject({ "@type": "Organization", name: "Alpha", logo: "https://m/l.png" });
    expect(websiteJsonLd({ name: "Alpha", url: "https://a.co.ke" })).toMatchObject({
      "@type": "WebSite",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://a.co.ke/catalog?search={search_term_string}",
      },
    });
  });
});

describe("buildMerchantFeedXml", () => {
  const xml = buildMerchantFeedXml({ title: "Shop & Co", link: "https://shop.example/" }, [
    {
      id: "SKU-1",
      name: "Cement 50kg",
      url: "https://shop.example/catalog/SKU-1",
      images: ["https://img.example/a.jpg", "https://img.example/b.jpg"],
      price: 780,
      currency: "KES",
      brand: "Bamburi",
      category: "Building",
      availableQuantity: 12,
    },
    {
      id: "SKU-2",
      name: "Nails <2in>",
      url: "https://shop.example/catalog/SKU-2",
      images: [],
      price: 150.5,
      currency: "KES",
      availableQuantity: 0,
    },
  ]);

  it("lists each product with price, stock, images and brand", () => {
    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(xml).toContain("<g:id>SKU-1</g:id>");
    expect(xml).toContain("<g:price>780.00 KES</g:price>");
    expect(xml).toContain("<g:availability>in_stock</g:availability>");
    expect(xml).toContain("<g:image_link>https://img.example/a.jpg</g:image_link>");
    expect(xml).toContain(
      "<g:additional_image_link>https://img.example/b.jpg</g:additional_image_link>",
    );
    expect(xml).toContain("<g:brand>Bamburi</g:brand>");
  });

  it("marks sold-out items, flags missing brands and escapes text", () => {
    expect(xml).toContain("<g:price>150.50 KES</g:price>");
    expect(xml).toContain("<g:availability>out_of_stock</g:availability>");
    expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(xml).toContain("Nails &lt;2in&gt;");
    expect(xml).toContain("<title>Shop &amp; Co</title>");
  });
});
