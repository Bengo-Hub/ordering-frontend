/**
 * The retail home hero's slides, in a fixed order:
 * 1. the tenant's own promotion banners (POS Discounts, "show on storefront"), unchanged;
 * 2. "fact" slides built from data the page already has: how many products and categories, the
 *    top categories, brands with real logos, live deals, delivery time and fee, pickup points;
 * 3. generic shopping slides (secure M-Pesa checkout, delivery, pickup, order tracking) to fill
 *    up when the store has little data yet.
 * Every claim comes from the store's own data or from what the platform does for every store
 * (M-Pesa checkout, order tracking); nothing is invented, and no logo is drawn for a brand that
 * has none. Pure, so the slide order and wording are unit tested.
 */

import { orgRoute } from "@/lib/routes";

/** Background treatment; the carousel maps each to brand colours or a fixed gradient. */
export type HeroTone = "brand" | "night" | "accent" | "emerald" | "sky";

export interface HeroSlide {
  id: string;
  kind: "promo" | "fact" | "generic";
  eyebrow?: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  tone: HeroTone;
  /** A promo banner's own picture. */
  imageUrl?: string;
  /** Up to three of the store's own product photos, shown as a collage. */
  images?: string[];
  /** Real brand logos (only brands that have one). */
  logos?: { name: string; url: string; href: string }[];
  /** Quick links, e.g. top categories. */
  chips?: { label: string; href: string }[];
  /** Icon hint for fact and generic slides. */
  icon?: "store" | "tag" | "truck" | "pin" | "shield" | "package" | "grid" | "award";
  backgroundColor?: string;
  textColor?: string;
  isFlashSale?: boolean;
  endAt?: string;
  useCase?: string;
}

export interface HeroBannerInput {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  imageUrl?: string | undefined;
  backgroundColor?: string | undefined;
  textColor?: string | undefined;
  isFlashSale?: boolean | undefined;
  endAt?: string | undefined;
  useCase?: string | undefined;
}

export interface HeroSlideInput {
  orgSlug: string;
  /** "Products", "Items" ... from the tenant's use-case copy. */
  itemLabelPlural: string;
  banners: HeroBannerInput[];
  /** Total products in the catalogue (the listing's total), when known. */
  productCount?: number | undefined;
  /** Top-level categories, in display order. */
  categories: { id: string; name: string }[];
  brands: { id: string; name: string; logoUrl?: string | undefined }[];
  /** Stores / pickup points. */
  outlets: { name: string; address?: string | undefined }[];
  /** Product photos for the catalogue slide collage. */
  productImages: string[];
  /** Live deals that match products on the page. */
  dealsCount: number;
  /** The biggest real percentage saving among those deals. */
  maxDiscountPercent?: number | undefined;
  /** Delivery time ("30-45 min") and fee label ("KES 200 delivery"), each empty when unknown. */
  delivery?: { time?: string | undefined; feeLabel?: string | undefined } | undefined;
  /** Whether the store offers pickup. */
  pickup: boolean;
  /** Most slides to show; promo banners are always kept. Default 6. */
  maxSlides?: number;
}

const TONES: HeroTone[] = ["brand", "night", "accent", "emerald", "sky"];
const MIN_SLIDES = 3;

function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "Gachie, Westbay Mall" from a store name and address, without naming the place twice. */
function pickupPlace(name: string, address: string | undefined): string {
  const a = address?.trim();
  if (!a) return name;
  return a.toLowerCase().includes(name.trim().toLowerCase()) ? a : `${name}, ${a}`;
}

export function buildHeroSlides(input: HeroSlideInput): HeroSlide[] {
  const r = (path: string) => orgRoute(input.orgSlug, path);
  const label = input.itemLabelPlural.toLowerCase() || "products";

  const promos: HeroSlide[] = input.banners.map((b) => ({
    id: `promo-${b.id}`,
    kind: "promo",
    title: b.title,
    subtitle: b.subtitle,
    ctaText: b.ctaText,
    ctaLink: b.ctaLink,
    tone: "night",
    ...(b.imageUrl ? { imageUrl: b.imageUrl } : {}),
    ...(b.backgroundColor ? { backgroundColor: b.backgroundColor } : {}),
    ...(b.textColor ? { textColor: b.textColor } : {}),
    ...(b.isFlashSale ? { isFlashSale: true } : {}),
    ...(b.endAt ? { endAt: b.endAt } : {}),
    ...(b.useCase ? { useCase: b.useCase } : {}),
  }));

  const facts: Omit<HeroSlide, "tone">[] = [];
  const cats = input.categories.filter((c) => c.name.trim());

  if (input.dealsCount > 0) {
    facts.push({
      id: "fact-deals",
      kind: "fact",
      icon: "tag",
      eyebrow: "On offer now",
      title: `${plural(input.dealsCount, "deal", "deals")} live in store`,
      subtitle:
        input.maxDiscountPercent && input.maxDiscountPercent > 0
          ? `Save up to ${input.maxDiscountPercent}% on selected ${label}.`
          : `Discounts on selected ${label}, while they last.`,
      ctaText: "See deals",
      ctaLink: r("/catalog?filter=flash_sale"),
    });
  }

  if (input.productCount && input.productCount > 0) {
    const names = cats.slice(0, 3).map((c) => c.name);
    facts.push({
      id: "fact-catalog",
      kind: "fact",
      icon: "store",
      eyebrow: "Shop online",
      title: plural(input.productCount, label.replace(/s$/, ""), label),
      subtitle:
        cats.length > 0
          ? `Across ${plural(cats.length, "category", "categories")}${names.length ? `, from ${listNames(names)}` : ""}.`
          : `Browse the full range and order in a few taps.`,
      ctaText: "Browse catalog",
      ctaLink: r("/catalog"),
      ...(input.productImages.length > 0 ? { images: input.productImages.slice(0, 3) } : {}),
    });
  }

  if (cats.length >= 2) {
    facts.push({
      id: "fact-categories",
      kind: "fact",
      icon: "grid",
      eyebrow: "Popular categories",
      title: "Find it fast by category",
      subtitle: `Start with ${listNames(cats.slice(0, 3).map((c) => c.name))}.`,
      ctaText: "All categories",
      ctaLink: r("/catalog"),
      chips: cats.slice(0, 4).map((c) => ({
        label: c.name,
        href: r(`/catalog?category=${encodeURIComponent(c.id)}`),
      })),
    });
  }

  const logos = input.brands
    .filter((b) => !!b.logoUrl)
    .map((b) => ({
      name: b.name,
      url: b.logoUrl as string,
      href: r(`/catalog?brand=${encodeURIComponent(b.id)}`),
    }));
  if (logos.length >= 2) {
    facts.push({
      id: "fact-brands",
      kind: "fact",
      icon: "award",
      eyebrow: "Top brands",
      title: "Brands you know, in one place",
      subtitle: `Shop ${listNames(logos.slice(0, 3).map((l) => l.name))} and more.`,
      ctaText: "Shop brands",
      ctaLink: r("/catalog"),
      logos: logos.slice(0, 6),
    });
  }

  const time = input.delivery?.time?.trim();
  const fee = input.delivery?.feeLabel?.trim();
  const hasDelivery = !!(time || fee);
  if (hasDelivery) {
    facts.push({
      id: "fact-delivery",
      kind: "fact",
      icon: "truck",
      eyebrow: "Delivery",
      title: time ? `Delivered in ${time}` : "Delivered to your door",
      subtitle: fee ? `${fee}. Track your order live.` : "Order online and track it live.",
      ctaText: "Start shopping",
      ctaLink: r("/catalog"),
    });
  }

  const hasPickup = input.pickup && input.outlets.length > 0;
  if (hasPickup) {
    const one = input.outlets.length === 1 ? input.outlets[0]! : null;
    facts.push({
      id: "fact-pickup",
      kind: "fact",
      icon: "pin",
      eyebrow: "Click and collect",
      title: one ? "Order online, pick up in store" : `${input.outlets.length} pickup points`,
      subtitle: one
        ? `Collect from ${pickupPlace(one.name, one.address)}.`
        : `Pick up from ${listNames(input.outlets.slice(0, 3).map((o) => o.name))}.`,
      ctaText: "Order for pickup",
      ctaLink: r("/catalog"),
    });
  }

  const generics: Omit<HeroSlide, "tone">[] = [
    {
      id: "generic-mpesa",
      kind: "generic",
      icon: "shield",
      eyebrow: "Secure checkout",
      title: "Pay securely with M-Pesa",
      subtitle: "Pay on your phone at checkout and get your receipt straight away.",
      ctaText: "Shop now",
      ctaLink: r("/catalog"),
    },
    ...(hasDelivery
      ? []
      : [
          {
            id: "generic-delivery",
            kind: "generic" as const,
            icon: "truck" as const,
            eyebrow: "Shop from anywhere",
            title: "Order online, delivered to you",
            subtitle: `Add ${label} to your cart and choose delivery or pickup at checkout.`,
            ctaText: "Start shopping",
            ctaLink: r("/catalog"),
          },
        ]),
    {
      id: "generic-track",
      kind: "generic",
      icon: "package",
      eyebrow: "Always in the loop",
      title: "Track every order",
      subtitle: "Follow your order from confirmation to your door.",
      ctaText: "Browse catalog",
      ctaLink: r("/catalog"),
    },
    ...(hasPickup
      ? []
      : [
          {
            id: "generic-pickup",
            kind: "generic" as const,
            icon: "pin" as const,
            eyebrow: "Click and collect",
            title: "Shop online, pick up in store",
            subtitle: "Skip the queue: order now and collect when it suits you.",
            ctaText: "Shop now",
            ctaLink: r("/catalog"),
          },
        ]),
  ];

  const max = Math.max(input.maxSlides ?? 6, promos.length);
  const filled = [...facts];
  for (const g of generics) {
    if (promos.length + filled.length >= MIN_SLIDES) break;
    filled.push(g);
  }
  const rest = filled
    .slice(0, Math.max(0, max - promos.length))
    .map((s, i) => ({ ...s, tone: TONES[i % TONES.length]! }) as HeroSlide);
  return [...promos, ...rest];
}
