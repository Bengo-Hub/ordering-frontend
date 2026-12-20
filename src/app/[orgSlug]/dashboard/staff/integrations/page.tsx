"use client";

import { useParams } from "next/navigation";
import { ExternalLink, MapPin } from "lucide-react";

import { RequireAuth } from "@/components/auth/require-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MARKETFLOW_UI_URL } from "@/lib/app-urls";

/**
 * The Google Business Profile moved to MarketFlow on 20 December 2026 (owner decision): almost
 * every business uses MarketFlow, and not every business uses ordering. Connecting, choosing the
 * location, reading and answering reviews all happen there. Ordering still shows "Review us on
 * Google" after an order, with the review link MarketFlow keeps on the business's account.
 */
export default function GoogleBusinessMovedPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const target = `${MARKETFLOW_UI_URL}/${encodeURIComponent(orgSlug)}/settings/integrations`;
  return (
    <RequireAuth
      roles={["admin", "superuser"]}
      permissions={["ordering.config.manage"]}
      permissionOperator="or"
    >
      <div className="mx-auto w-full max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="size-5" aria-hidden />
              Google Business Profile
            </CardTitle>
            <CardDescription>
              Your Google Business Profile is now connected and managed in MarketFlow: reviews,
              replies, your profile and your review link. A connection made here before is copied to
              MarketFlow, so there is no need to connect again.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              Customers still see &quot;Review us on Google&quot; after their order here, using the
              review link from MarketFlow. Without a Google connection, the link can also be pasted
              in your Codevertex account settings (Branding, Contact).
            </p>
            <Button asChild>
              <a href={target} target="_blank" rel="noreferrer">
                Open Google Business Profile in MarketFlow
                <ExternalLink className="ml-1.5 size-4" aria-hidden />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </RequireAuth>
  );
}
