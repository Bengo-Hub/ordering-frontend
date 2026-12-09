import { create } from "zustand";

import type { CatalogVariant, ModifierGroup } from "@/types/catalog";

/** What a product card already knows; the quick view loads the rest (gallery, variants). */
export interface QuickViewItem {
  id: string;
  name: string;
  description?: string | undefined;
  /** List price before any deal. */
  price: number;
  currency?: string | undefined;
  image?: string | undefined;
  outletId?: string | undefined;
  outletName?: string | undefined;
  category?: string | undefined;
  href: string;
  hasVariants?: boolean | undefined;
  variants?: CatalogVariant[] | undefined;
  modifierGroups?: ModifierGroup[] | undefined;
}

interface QuickViewState {
  item: QuickViewItem | null;
  open: (item: QuickViewItem) => void;
  close: () => void;
}

/** The product open in the quick view, one at a time for the whole page. */
export const useQuickViewStore = create<QuickViewState>()((set) => ({
  item: null,
  open: (item) => set({ item }),
  close: () => set({ item: null }),
}));
