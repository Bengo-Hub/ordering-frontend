import { describe, expect, it } from "vitest";

import { buildHeroSlides, type HeroSlideInput } from "@/lib/hero-slides";

const base: HeroSlideInput = {
  orgSlug: "shop",
  itemLabelPlural: "Products",
  banners: [],
  categories: [],
  brands: [],
  outlets: [],
  productImages: [],
  dealsCount: 0,
  pickup: false,
};

describe("buildHeroSlides", () => {
  it("puts tenant promo banners first, unchanged", () => {
    const slides = buildHeroSlides({
      ...base,
      productCount: 120,
      categories: [{ id: "c1", name: "Toys" }],
      banners: [
        {
          id: "p1",
          title: "Easter sale",
          subtitle: "Up to 30% off",
          ctaText: "Shop",
          ctaLink: "/shop/catalog",
          imageUrl: "https://media.example.com/a.jpg",
          backgroundColor: "#112233",
          isFlashSale: true,
          endAt: "2026-12-31T00:00:00Z",
        },
      ],
    });
    expect(slides[0]).toMatchObject({
      id: "promo-p1",
      kind: "promo",
      title: "Easter sale",
      imageUrl: "https://media.example.com/a.jpg",
      backgroundColor: "#112233",
      isFlashSale: true,
    });
    expect(slides[1]!.kind).toBe("fact");
  });

  it("falls back to generic e-commerce slides when the store has no data", () => {
    const slides = buildHeroSlides(base);
    expect(slides.length).toBeGreaterThanOrEqual(3);
    expect(slides.every((s) => s.kind === "generic")).toBe(true);
    expect(slides.every((s) => s.ctaLink.startsWith("/shop/"))).toBe(true);
    expect(slides.map((s) => s.title).join(" ")).toMatch(/M-Pesa/);
  });

  it("states the real product and category counts with category names", () => {
    const slides = buildHeroSlides({
      ...base,
      productCount: 1857,
      categories: [
        { id: "a", name: "Home & Living" },
        { id: "b", name: "Stationery" },
        { id: "c", name: "Toys" },
      ],
      productImages: ["i1", "i2", "i3", "i4"],
    });
    const catalog = slides.find((s) => s.id === "fact-catalog")!;
    expect(catalog.title).toBe("1,857 products");
    expect(catalog.subtitle).toContain("3 categories");
    expect(catalog.images).toEqual(["i1", "i2", "i3"]);
    expect(catalog.ctaLink).toBe("/shop/catalog");
  });

  it("links the top categories slide to each category", () => {
    const slides = buildHeroSlides({
      ...base,
      categories: [
        { id: "a", name: "Home & Living" },
        { id: "b", name: "Stationery" },
      ],
    });
    const cats = slides.find((s) => s.id === "fact-categories")!;
    expect(cats.chips).toEqual([
      { label: "Home & Living", href: "/shop/catalog?category=a" },
      { label: "Stationery", href: "/shop/catalog?category=b" },
    ]);
  });

  it("shows only real brand logos and needs at least two", () => {
    const one = buildHeroSlides({
      ...base,
      brands: [
        { id: "b1", name: "Pegler", logoUrl: "https://m/p.png" },
        { id: "b2", name: "NoLogo" },
      ],
    });
    expect(one.find((s) => s.id === "fact-brands")).toBeUndefined();

    const two = buildHeroSlides({
      ...base,
      brands: [
        { id: "b1", name: "Pegler", logoUrl: "https://m/p.png" },
        { id: "b2", name: "NoLogo" },
        { id: "b3", name: "Danco", logoUrl: "https://m/d.png" },
      ],
    });
    const brands = two.find((s) => s.id === "fact-brands")!;
    expect(brands.logos).toEqual([
      { name: "Pegler", url: "https://m/p.png", href: "/shop/catalog?brand=b1" },
      { name: "Danco", url: "https://m/d.png", href: "/shop/catalog?brand=b3" },
    ]);
  });

  it("adds a deals slide with the best real discount", () => {
    const slides = buildHeroSlides({ ...base, dealsCount: 4, maxDiscountPercent: 25 });
    const deals = slides.find((s) => s.id === "fact-deals")!;
    expect(deals.title).toContain("4 deals");
    expect(deals.subtitle).toContain("25%");
    expect(deals.ctaLink).toBe("/shop/catalog?filter=flash_sale");
  });

  it("uses one deal in the singular and no percent when unknown", () => {
    const deals = buildHeroSlides({ ...base, dealsCount: 1 }).find((s) => s.id === "fact-deals")!;
    expect(deals.title).toContain("1 deal ");
    expect(deals.subtitle).not.toMatch(/%/);
  });

  it("states delivery time and fee, and skips delivery when the store does not deliver", () => {
    const yes = buildHeroSlides({
      ...base,
      delivery: { time: "30-45 min", feeLabel: "KES 200 delivery" },
    });
    const d = yes.find((s) => s.id === "fact-delivery")!;
    expect(d.title).toContain("30-45 min");
    expect(d.subtitle).toContain("KES 200 delivery");
    // The generic delivery slide is never shown beside the real one.
    expect(yes.find((s) => s.id === "generic-delivery")).toBeUndefined();

    const none = buildHeroSlides({ ...base, delivery: { time: "", feeLabel: "" } });
    expect(none.find((s) => s.id === "fact-delivery")).toBeUndefined();
  });

  it("names the pickup point, or counts several", () => {
    const one = buildHeroSlides({
      ...base,
      pickup: true,
      outlets: [{ name: "Gachie", address: "Westbay Mall" }],
    });
    expect(one.find((s) => s.id === "fact-pickup")!.subtitle).toContain("Gachie, Westbay Mall");

    // The address already names the place: it is not said twice.
    const named = buildHeroSlides({
      ...base,
      pickup: true,
      outlets: [{ name: "Gachie", address: "Westbay Mall, Floor R, Red Hill, Gachie" }],
    });
    expect(named.find((s) => s.id === "fact-pickup")!.subtitle).toBe(
      "Collect from Westbay Mall, Floor R, Red Hill, Gachie.",
    );

    const many = buildHeroSlides({
      ...base,
      pickup: true,
      outlets: [{ name: "A" }, { name: "B" }, { name: "C" }],
    });
    expect(many.find((s) => s.id === "fact-pickup")!.title).toContain("3 pickup points");

    const off = buildHeroSlides({ ...base, pickup: false, outlets: [{ name: "A" }] });
    expect(off.find((s) => s.id === "fact-pickup")).toBeUndefined();
  });

  it("caps the slide count but always keeps promo banners", () => {
    const banners = Array.from({ length: 3 }, (_, i) => ({
      id: `p${i}`,
      title: `Promo ${i}`,
      subtitle: "",
      ctaText: "Go",
      ctaLink: "/shop/catalog",
    }));
    const slides = buildHeroSlides({
      ...base,
      banners,
      productCount: 10,
      categories: [{ id: "a", name: "A" }],
      dealsCount: 2,
      pickup: true,
      outlets: [{ name: "A" }],
      maxSlides: 4,
    });
    expect(slides).toHaveLength(4);
    expect(slides.slice(0, 3).every((s) => s.kind === "promo")).toBe(true);
  });

  it("gives every slide a unique id and a tone", () => {
    const slides = buildHeroSlides({
      ...base,
      productCount: 5,
      categories: [{ id: "a", name: "A" }],
      dealsCount: 1,
    });
    expect(new Set(slides.map((s) => s.id)).size).toBe(slides.length);
    expect(slides.every((s) => !!s.tone)).toBe(true);
  });
});
