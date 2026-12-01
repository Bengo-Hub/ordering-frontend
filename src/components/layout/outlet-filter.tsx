"use client";

import { useAuthStore } from "@/store/auth";
import { useOutletFilterStore, type OutletOption } from "@/store/outlet-filter";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Store, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { serviceUrl } from "@/lib/service-urls";

const AUTH_API_URL = serviceUrl("sso");

interface OutletListItem {
  id: string;
  code: string;
  name: string;
  use_case?: string;
  is_hq?: boolean;
  status?: string;
}

async function fetchOutlets(accessToken: string, tenantSlug: string): Promise<OutletListItem[]> {
  const res = await fetch(`${AUTH_API_URL}/api/v1/tenants/${tenantSlug}/outlets`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const list: OutletListItem[] = Array.isArray(data) ? data : (data.outlets ?? data.data ?? []);
  return list.filter((o) => o.status !== "archived");
}

/**
 * OutletFilter — branch/outlet selector for ordering-frontend staff dashboard.
 * Visible for HQ users, admins, and managers. Hidden for regular staff and customers.
 * Syncs the selected outlet to X-Outlet-ID header via the outlet-id getter in base.ts.
 */
export function OutletFilter({ className }: { className?: string }) {
  const user = useAuthStore((s) => s.user);
  const session = useAuthStore((s) => s.session);

  const canFilter = !!(
    (user as any)?.isPlatformOwner ||
    (user as any)?.isSuperUser ||
    (user as any)?.is_platform_owner ||
    (user as any)?.roles?.some((r: string) =>
      ["admin", "superuser", "manager", "staff"].includes(r),
    )
  );

  const { selectedOutlet, outlets, setOutlets, selectOutlet, clearOutlet } = useOutletFilterStore();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const slug = (user as any)?.tenant_slug || (user as any)?.tenantSlug || "";

  const { data: fetched = [] } = useQuery<OutletListItem[]>({
    queryKey: ["outlet_list", slug],
    queryFn: () => fetchOutlets(session?.accessToken ?? "", slug),
    enabled: canFilter && !!session?.accessToken && !!slug,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (fetched.length > 0) {
      setOutlets(
        fetched.map((o) => ({
          id: o.id,
          code: o.code,
          name: o.name,
          ...(o.use_case !== undefined && { useCase: o.use_case }),
          ...(o.is_hq !== undefined && { isHq: o.is_hq }),
        })),
      );
    }
  }, [fetched, setOutlets]);

  if (!canFilter || outlets.length === 0) return null;

  const filtered = search
    ? outlets.filter(
        (o) =>
          o.name.toLowerCase().includes(search.toLowerCase()) ||
          o.code.toLowerCase().includes(search.toLowerCase()),
      )
    : outlets;

  const label = selectedOutlet ? selectedOutlet.name : "All Outlets";

  return (
    <div className={cn("relative", className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-w-40 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <Store className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate text-left">{label}</span>
        {selectedOutlet && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearOutlet();
            }}
            className="rounded p-0.5 hover:bg-muted-foreground/20"
            aria-label="Clear outlet filter"
          >
            <X className="size-3" />
          </button>
        )}
        <ChevronDown
          className={cn(
            "size-3.5 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => {
              setOpen(false);
              setSearch("");
            }}
            aria-hidden
          />
          <div className="absolute left-0 top-full z-50 mt-1 flex w-64 flex-col rounded-xl border border-border bg-popover shadow-xl">
            {outlets.length > 5 && (
              <div className="border-b border-border p-2">
                <input
                  autoFocus
                  placeholder="Search outlets…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg bg-accent/30 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                clearOutlet();
                setOpen(false);
                setSearch("");
              }}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-muted",
                !selectedOutlet && "bg-primary/10 text-primary",
              )}
            >
              {!selectedOutlet ? (
                <Check className="size-3.5 shrink-0" />
              ) : (
                <span className="size-3.5 shrink-0" />
              )}
              All Outlets
            </button>

            <div className="max-h-56 overflow-y-auto">
              {filtered.map((o) => {
                const selected = selectedOutlet?.id === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      selectOutlet(o);
                      setOpen(false);
                      setSearch("");
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted",
                      selected && "bg-primary/5",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-3.5 shrink-0 items-center justify-center rounded-full border",
                        selected ? "border-primary bg-primary" : "border-border",
                      )}
                    >
                      {selected && <span className="size-1.5 rounded-full bg-primary-foreground" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{o.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {o.code}
                        {o.useCase ? ` · ${o.useCase}` : ""}
                        {o.isHq ? " · HQ" : ""}
                      </span>
                    </span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No outlets found
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
