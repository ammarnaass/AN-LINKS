export type StoreCategoryFilter =
  | "ALL"
  | "DIGITAL"
  | "COURSE"
  | "BUNDLE"
  | "LEAD_MAGNET"
  | "LOCKED_MEDIA"
  | "TIP";

export interface StoreFilterableProduct {
  id: string;
  title: string;
  description?: string | null;
  productType: string;
}

export const STORE_CATEGORY_TABS: { id: StoreCategoryFilter; labelKey: string }[] = [
  { id: "ALL", labelKey: "bio.storeTabs.ALL" },
  { id: "LEAD_MAGNET", labelKey: "bio.storeTabs.LEAD_MAGNET" },
  { id: "BUNDLE", labelKey: "bio.storeTabs.BUNDLE" },
  { id: "DIGITAL", labelKey: "bio.storeTabs.DIGITAL" },
  { id: "COURSE", labelKey: "bio.storeTabs.COURSE" },
  { id: "LOCKED_MEDIA", labelKey: "bio.storeTabs.LOCKED_MEDIA" },
  { id: "TIP", labelKey: "bio.storeTabs.TIP" },
];

/**
 * Filters digital storefront products by selected category pill and instant search query.
 */
export function filterStorefrontProducts<T extends StoreFilterableProduct>(
  products: T[],
  options: { category: StoreCategoryFilter; query: string }
): T[] {
  const cleanQuery = options.query.trim().toLowerCase();

  return products.filter((item) => {
    const matchesCategory =
      options.category === "ALL"
        ? true
        : options.category === "COURSE"
          ? item.productType === "COURSE" || item.productType === "MEMBERSHIP"
          : item.productType === options.category;

    if (!matchesCategory) return false;
    if (!cleanQuery) return true;

    const hay = `${item.title} ${item.description || ""}`.toLowerCase();
    return hay.includes(cleanQuery);
  });
}
