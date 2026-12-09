import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** What the compare tray and table need without another request. */
export interface CompareItem {
  id: string;
  name: string;
  price: number;
  originalPrice?: number | undefined;
  currency?: string | undefined;
  image?: string | undefined;
  href?: string | undefined;
}

/** Most products side by side; a fifth is refused rather than pushing one out. */
export const COMPARE_LIMIT = 4;

export type CompareResult = "added" | "removed" | "full";

export function toggleCompare(
  list: CompareItem[],
  item: CompareItem,
): { list: CompareItem[]; result: CompareResult } {
  if (list.some((i) => i.id === item.id))
    return { list: list.filter((i) => i.id !== item.id), result: "removed" };
  if (list.length >= COMPARE_LIMIT) return { list, result: "full" };
  return { list: [...list, item], result: "added" };
}

interface CompareState {
  byTenant: Record<string, CompareItem[]>;
  toggle: (orgSlug: string, item: CompareItem) => CompareResult;
  remove: (orgSlug: string, id: string) => void;
  clear: (orgSlug: string) => void;
}

/** Products picked for comparison, per tenant, kept on this device only. */
export const useCompareStore = create<CompareState>()(
  persist(
    (set, get) => ({
      byTenant: {},
      toggle: (orgSlug, item) => {
        const { list, result } = toggleCompare(get().byTenant[orgSlug] ?? [], item);
        if (result !== "full") set((s) => ({ byTenant: { ...s.byTenant, [orgSlug]: list } }));
        return result;
      },
      remove: (orgSlug, id) =>
        set((s) => ({
          byTenant: {
            ...s.byTenant,
            [orgSlug]: (s.byTenant[orgSlug] ?? []).filter((i) => i.id !== id),
          },
        })),
      clear: (orgSlug) =>
        set((s) => {
          const next = { ...s.byTenant };
          delete next[orgSlug];
          return { byTenant: next };
        }),
    }),
    {
      name: "ordering-compare",
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

const EMPTY: CompareItem[] = [];

/** This tenant's compare list (stable empty array when none). */
export function useCompareList(orgSlug: string): CompareItem[] {
  return useCompareStore((s) => s.byTenant[orgSlug] ?? EMPTY);
}
