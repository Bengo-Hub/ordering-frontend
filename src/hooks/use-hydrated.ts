"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server render and during hydration, true on every client render after it.
 * Lets a component read browser-only state (storage, window) during render once hydration is
 * done, the same timing as a mount effect, without a setState inside an effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
