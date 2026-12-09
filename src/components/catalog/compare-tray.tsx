"use client";

/** Floating tray of the products picked for comparison (up to four), with a link to compare. */

import { GitCompareArrows, X } from "lucide-react";
import Link from "next/link";

import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { useHydrated } from "@/hooks/use-hydrated";
import { orgRoute } from "@/lib/routes";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { COMPARE_LIMIT, useCompareList, useCompareStore } from "@/store/compare";

export function CompareTray() {
  const orgSlug = useOrgSlug();
  const hydrated = useHydrated();
  const list = useCompareList(orgSlug);
  const remove = useCompareStore((s) => s.remove);
  const clear = useCompareStore((s) => s.clear);
  if (!hydrated || list.length === 0) return null;

  return (
    <aside
      aria-label="Products to compare"
      data-testid="compare-tray"
      className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-border bg-card/95 p-2.5 shadow-2xl backdrop-blur md:bottom-4"
    >
      <ul className="flex min-w-0 flex-1 gap-2">
        {list.map((i) => (
          <li key={i.id} className="relative">
            <span className="relative block size-11 overflow-hidden rounded-lg bg-muted">
              <ImageWithFallback
                src={i.image}
                alt={i.name}
                fill
                sizes="44px"
                iconClassName="size-5"
              />
            </span>
            <button
              type="button"
              onClick={() => remove(orgSlug, i.id)}
              aria-label={`Remove ${i.name} from compare`}
              className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-foreground text-background shadow"
            >
              <X className="size-3" aria-hidden />
            </button>
          </li>
        ))}
        <li className="hidden self-center text-xs text-muted-foreground sm:block">
          {list.length}/{COMPARE_LIMIT}
        </li>
      </ul>
      <button
        type="button"
        onClick={() => clear(orgSlug)}
        className="min-h-10 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        Clear
      </button>
      <Link
        href={orgRoute(orgSlug, "/compare")}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow"
      >
        <GitCompareArrows className="size-4" aria-hidden />
        Compare ({list.length})
      </Link>
    </aside>
  );
}
