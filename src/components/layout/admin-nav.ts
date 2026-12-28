"use client";

import {
  BarChart3,
  Bell,
  Bike,
  CalendarRange,
  ClipboardList,
  FileLock,
  Gauge,
  type LucideIcon,
  MapPin,
  MapPinned,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";

import { useRecapNavBadge } from "@bengo-hub/shared-ui-lib/recap";
import { useSubscription } from "@/hooks/use-subscription";
import {
  INVENTORY_UI_URL,
  LOGISTICS_UI_URL,
  NOTIFICATIONS_UI_URL,
  TREASURY_UI_URL,
} from "@/lib/app-urls";
import { userCanAccess, userHasRole } from "@/lib/auth/permissions";
import type { Permission, UserRole } from "@/lib/auth/types";
import { useOrgSlug } from "@/providers/org-slug-provider";
import { useAuthStore } from "@/store/auth";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Opens the sibling app that owns the data (inventory, notifications, logistics). */
  external?: boolean;
  /** True when the plan lacks the item's feature: it stays visible with a lock. */
  locked?: boolean;
  /** Small chip after the label ("New" for the Year in Review in season). */
  badge?: string;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

/** Roles that may open the staff dashboard. */
export const STAFF_ROLES: UserRole[] = [
  "staff",
  "admin",
  "superuser",
  "manager",
  "member",
] as UserRole[];

/** True for platform owners and superusers (the /platform section). */
export function useIsPlatformOwner(): boolean {
  const user = useAuthStore((s) => s.user);
  return !!(user?.is_platform_owner || user?.isSuperUser || user?.roles?.includes("superuser"));
}

/**
 * The staff and platform navigation in one place: the admin sidebar renders it and the
 * customer menu only links into it. Each item uses the same role or permission rule its
 * page enforces; plan-gated items stay visible with a lock instead of disappearing.
 */
export function useAdminNav(): AdminNavGroup[] {
  const orgSlug = useOrgSlug();
  const user = useAuthStore((s) => s.user);
  const { hasFeature } = useSubscription();
  const isPlatformOwner = useIsPlatformOwner();
  const isStaff = userHasRole(user, STAFF_ROLES);
  const isAdmin = userHasRole(user, ["admin", "superuser"] as UserRole[]);
  // "New" on Year in Review while the season runs, until the page is opened.
  const recapBadge = useRecapNavBadge("ordering");
  const can = (permissions: string[], roles: string[] = ["admin", "superuser", "manager"]) =>
    userCanAccess(user, {
      roles: roles as UserRole[],
      permissions: permissions as Permission[],
      permissionOperator: "or",
    });

  const groups: AdminNavGroup[] = [];

  if (isPlatformOwner) {
    groups.push({
      label: "Platform",
      items: [{ label: "Platform admin", href: "/platform", icon: Shield }],
    });
  }
  if (!isStaff) return groups;

  const operations: AdminNavItem[] = [
    { label: "Order queue", href: "/dashboard/staff", icon: ClipboardList },
    // The menu, prices and stock live in inventory; ordering only sells what it publishes.
    {
      label: "Menu",
      href: `${INVENTORY_UI_URL}/${orgSlug}/catalog`,
      icon: UtensilsCrossed,
      external: true,
    },
  ];
  if (can(["ordering.orders.delete"], ["admin", "superuser"])) {
    // Treasury holds the money, so refunds waiting to be paid are listed with its transactions.
    operations.push({
      label: "Refunds",
      href: `${TREASURY_UI_URL}/${orgSlug}/transactions`,
      icon: RotateCcw,
      external: true,
    });
  }
  // Senders, templates and message branding are managed in notifications.
  operations.push({
    label: "Notifications",
    href: `${NOTIFICATIONS_UI_URL}/settings`,
    icon: Bell,
    external: true,
  });
  groups.push({ label: "Operations", items: operations });

  if (can(["ordering.analytics.view"])) {
    groups.push({
      label: "Insights",
      items: [
        {
          label: "Analytics",
          href: "/dashboard/staff/analytics",
          icon: BarChart3,
          locked: !hasFeature("advanced_analytics"),
        },
        { label: "SLA performance", href: "/dashboard/staff/sla", icon: Gauge },
        {
          label: "Year in Review",
          href: "/dashboard/staff/year-in-review",
          icon: CalendarRange,
          locked: !hasFeature("year_recap"),
          ...(recapBadge ? { badge: recapBadge } : {}),
        },
      ],
    });
  }

  groups.push({
    label: "Delivery",
    items: [
      {
        label: "Riders",
        href: `${LOGISTICS_UI_URL}/${orgSlug}/riders`,
        icon: Bike,
        external: true,
      },
      {
        label: "Delivery areas",
        href: `${LOGISTICS_UI_URL}/${orgSlug}/zones`,
        icon: MapPinned,
        external: true,
      },
    ],
  });

  const admin: AdminNavItem[] = [];
  if (isAdmin) admin.push({ label: "Settings", href: "/dashboard/staff/settings", icon: Settings });
  admin.push({ label: "Roles and permissions", href: "/dashboard/staff/roles", icon: ShieldCheck });
  // The Google Business Profile moved to MarketFlow (2026-12-20); this page links there.
  if (can(["ordering.config.manage"], ["admin", "superuser"])) {
    admin.push({ label: "Google Business", href: "/dashboard/staff/integrations", icon: MapPin });
  }
  if (isAdmin)
    admin.push({ label: "Compliance", href: "/dashboard/staff/compliance", icon: FileLock });
  groups.push({ label: "Administration", items: admin });

  return groups;
}
