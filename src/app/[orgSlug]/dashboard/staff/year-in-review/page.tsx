"use client";

import { useMemo, useState } from "react";
import { RecapPanel, asRecap, isRecapComputing } from "@bengo-hub/shared-ui-lib/recap";
import { toast } from "sonner";

import { RequireAuth } from "@/components/auth/require-auth";
import { useRecap, useRecapBrand, useRefreshRecap } from "@/hooks/use-recap";
import { useOrgSlug } from "@/providers/org-slug-provider";

function recentYears(now = new Date()): number[] {
  const y = now.getFullYear();
  return [y, y - 1, y - 2];
}

/** The business's online year: orders, sales, peaks, top items and deliveries. */
export default function YearInReviewPage() {
  const slug = useOrgSlug();
  const years = useMemo(() => recentYears(), []);
  const [year, setYear] = useState(years[0]);
  const brand = useRecapBrand(slug);
  const q = useRecap(slug, year);
  const refresh = useRefreshRecap(slug);

  const onRefresh = () =>
    refresh.mutate(year, {
      onError: (err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        toast.error(
          status === 429
            ? "Refreshed a moment ago. Try again in a few minutes."
            : "The year in review could not be refreshed.",
        );
      },
    });

  return (
    <RequireAuth
      roles={["admin", "superuser", "manager"]}
      permissions={["ordering.analytics.view"]}
      permissionOperator="or"
    >
      <div className="mx-auto w-full max-w-6xl">
        <RecapPanel
          appKey="ordering"
          recap={asRecap(q.data)}
          brand={brand}
          loading={q.isLoading || isRecapComputing(q.data)}
          error={q.isError ? q.error : undefined}
          onRetry={() => void q.refetch()}
          onRefresh={onRefresh}
          refreshing={refresh.isPending}
          years={years}
          year={year}
          onYearChange={setYear}
        />
      </div>
    </RequireAuth>
  );
}
