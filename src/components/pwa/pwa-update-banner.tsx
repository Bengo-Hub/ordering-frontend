"use client";

import { RefreshCw } from "lucide-react";
import { usePWAUpdate } from "@/hooks/use-pwa-update";

export function PWAUpdateBanner() {
  const { updateAvailable, applyUpdate } = usePWAUpdate();

  if (!updateAvailable) return null;

  return (
    <div
      className="safe-area-pt fixed inset-x-0 top-0 z-[100] flex items-center justify-between gap-3 bg-primary px-4 py-2.5 text-primary-foreground shadow-lg"
      style={{ paddingTop: "max(env(safe-area-inset-top), 0.625rem)" }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <RefreshCw className="h-4 w-4 shrink-0 animate-spin" />
        <span className="truncate text-sm font-medium">A new version is available</span>
      </div>
      <button
        onClick={applyUpdate}
        className="min-h-[32px] shrink-0 rounded-lg bg-white/20 px-3 py-1 text-xs font-semibold transition-colors hover:bg-white/30"
      >
        Update now
      </button>
    </div>
  );
}
