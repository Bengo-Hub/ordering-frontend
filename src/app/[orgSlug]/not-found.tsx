"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { orgRoute } from "@/lib/routes";

export default function OrgNotFound() {
  // The business's slug is the path's first part (/urban-loft/...).
  const orgSlug = usePathname()?.split("/")[1] || "urban-loft";

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">
        The page you’re looking for doesn’t exist or was moved.
      </p>
      <div className="flex gap-2">
        <Button asChild variant="default">
          <Link href={orgRoute(orgSlug, "/")}>Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={orgRoute(orgSlug, "/catalog")}>Catalog</Link>
        </Button>
      </div>
    </div>
  );
}
