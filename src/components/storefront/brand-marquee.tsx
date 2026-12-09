"use client";

/**
 * Brand logo strip under the retail hero (Winstar style): the store's brands that have a real
 * logo, scrolling slowly sideways, each linking to its products. Hidden when no brand has a logo;
 * a brand without one is left out rather than drawn as a made-up mark.
 */

import Link from "next/link";
import { MediaImage } from "@bengo-hub/shared-ui-lib/media";

import { orgRoute } from "@/lib/routes";
import type { CatalogBrand } from "@/lib/api/catalog";

/** Below this many logos the strip does not scroll; it just sits centred. */
const SCROLL_FROM = 5;

export function BrandMarquee({
  brands,
  orgSlug,
  title,
}: {
  brands: CatalogBrand[] | undefined;
  orgSlug: string;
  title?: string;
}) {
  const withLogo = (brands ?? []).filter((b) => !!b.logoUrl);
  if (withLogo.length === 0) return null;
  const scrolls = withLogo.length >= SCROLL_FROM;

  const list = (copy: boolean) =>
    withLogo.map((b) => (
      <li
        key={`${copy ? "c-" : ""}${b.id}`}
        aria-hidden={copy || undefined}
        className={copy ? "shrink-0 motion-reduce:hidden" : "shrink-0"}
      >
        <Link
          href={orgRoute(orgSlug, `/catalog?brand=${encodeURIComponent(b.id)}`)}
          aria-label={b.name}
          tabIndex={copy ? -1 : undefined}
          className="flex h-16 w-32 items-center justify-center rounded-xl border border-border bg-white px-3 grayscale transition hover:border-primary/40 hover:shadow-md hover:grayscale-0 focus-visible:grayscale-0 sm:h-20 sm:w-40"
        >
          <MediaImage
            src={b.logoUrl as string}
            alt={copy ? "" : b.name}
            displayWidth={160}
            fit="contain"
            className="max-h-12 w-full object-contain sm:max-h-14"
          />
        </Link>
      </li>
    ));

  return (
    <section aria-label={title ?? "Our brands"} data-testid="brand-marquee">
      {title && (
        <h2 className="mb-3 text-base font-bold text-foreground sm:mb-4 sm:text-xl">{title}</h2>
      )}
      <div
        className={
          scrolls
            ? "brand-marquee scrollbar-hide overflow-x-auto motion-safe:overflow-hidden"
            : "overflow-x-auto"
        }
        style={
          scrolls
            ? ({
                "--marquee-duration": `${Math.max(20, withLogo.length * 4)}s`,
                maskImage:
                  "linear-gradient(to right, transparent, black 5%, black 95%, transparent)",
              } as React.CSSProperties)
            : undefined
        }
      >
        <ul
          className={
            scrolls
              ? "brand-marquee-track flex w-max gap-3 sm:gap-4"
              : "flex justify-center gap-3 sm:gap-4"
          }
        >
          {list(false)}
          {/* The second copy makes the loop seamless; screen readers and Tab skip it. */}
          {scrolls && list(true)}
        </ul>
      </div>
    </section>
  );
}
