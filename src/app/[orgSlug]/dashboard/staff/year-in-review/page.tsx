"use client";

import { useMemo, useState } from "react";
import { RecapPanel, asRecap, isRecapComputing, recapBrandFromTenant } from "@bengo-hub/shared-ui-lib/recap";
import { toast } from "sonner";

import { RequireAuth } from "@/components/auth/require-auth";
import { useBrandConfig } from "@/hooks/use-brand";
import { useRecap, useRefreshRecap } from "@/hooks/use-recap";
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
  const { data: brandConfig } = useBrandConfig();
  const brand = useMemo(
    () =>
      recapBrandFromTenant(
        brandConfig && {
          id: "",
          slug,
          name: brandConfig.name,
          orgName: brandConfig.name,
          logoUrl: brandConfig.logoUrl || null,
          primaryColor: brandConfig.primaryColor || null,
          secondaryColor: brandConfig.secondaryColor || null,
          useCase: brandConfig.useCase ?? "",
        },
      ),
    [brandConfig, slug],
  );
  const q = useRecap(slug, year);
  const refresh = useRefreshRecap(slug);

  const onRefresh = () =>
    refresh.mutate(year, {
      onError: (err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        toast.error(status === 429 ? "Refreshed a moment ago. Try again in a few minutes." : "The year in review could not be refreshed.");
      },
    });

  return (
    <RequireAuth
      roles={["admin", "superuser", "manager"]}
      permissions={["ordering.analytics.view"]}
      permissionOperator="or"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div>
          <h1 className="text-xl font-semibold">Year in Review</h1>
          <p className="text-sm text-muted-foreground">
            Your online year: orders, sales, the busiest times, what sold most and where it was delivered.
          </p>
        </div>
        <RecapPanel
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
