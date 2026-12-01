"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The wall clock in whole seconds, read as an external store that re-renders every `intervalMs`
 * while `active`. Null on the server render and during hydration, as the effect-driven version
 * was before its first tick.
 */
export function useNowSeconds(intervalMs: number, active: boolean): number | null {
  const subscribe = useCallback(
    (onTick: () => void) => {
      if (!active) return () => {};
      const id = setInterval(onTick, intervalMs);
      return () => clearInterval(id);
    },
    [intervalMs, active],
  );
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}

function endTime(endAt: string | null | undefined): number {
  return endAt ? new Date(endAt).getTime() : NaN;
}

/**
 * Live-updating "time remaining until `endAt`" label, recomputed on an interval
 * (default 30s — flash-sale countdowns don't need second-level precision).
 * Returns null once the deadline has passed or when `endAt` is absent.
 */
export function useCountdown(endAt: string | null | undefined, intervalMs = 30_000): string | null {
  const end = endTime(endAt);
  const nowSeconds = useNowSeconds(intervalMs, !Number.isNaN(end));
  if (Number.isNaN(end) || nowSeconds == null) return null;

  const diffMs = end - nowSeconds * 1000;
  if (diffMs <= 0) return null;
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `Ends in ${hours}h ${minutes}m`;
  if (minutes > 0) return `Ends in ${minutes}m`;
  return "Ends soon";
}

export interface CountdownParts {
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Hours, minutes and seconds left until `endAt`, ticking every second, for a hero timer. Only
 * ever fed a promotion's real end_at; null when there is none or it has passed, so callers
 * render no timer rather than an invented one.
 */
export function useCountdownParts(endAt: string | null | undefined): CountdownParts | null {
  const end = endTime(endAt);
  const nowSeconds = useNowSeconds(1000, !Number.isNaN(end));
  if (Number.isNaN(end) || nowSeconds == null) return null;

  const left = Math.max(0, Math.floor((end - nowSeconds * 1000) / 1000));
  if (left === 0) return null;
  return {
    hours: Math.floor(left / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
  };
}
