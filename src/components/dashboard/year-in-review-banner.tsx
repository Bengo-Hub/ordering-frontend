"use client";

import { RecapLauncher, asRecap } from "@bengo-hub/shared-ui-lib/recap";

import { useRecapBrand, useRecapLauncher } from "@/hooks/use-recap";
import { orgRoute } from "@/lib/routes";
import { useOrgSlug } from "@/providers/org-slug-provider";

/**
 * Year in Review banner at the top of the staff dashboard in season. ordering-backend decides
 * the dates; outside the season nothing renders. The first visit opens the one-time spotlight.
 */
export function YearInReviewBanner() {
  const orgSlug = useOrgSlug();
  const launcher = useRecapLauncher(orgSlug);
  const brand = useRecapBrand(orgSlug);
  return (
    <RecapLauncher
      recap={asRecap(launcher.data)}
      brand={brand}
      appKey="ordering"
      href={orgRoute(orgSlug, "/dashboard/staff/year-in-review")}
    />
  );
}
