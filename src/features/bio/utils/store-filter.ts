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

export const STORE_CATEGORY_TABS: { id: StoreCategoryFilter; label: string }[] = [
  { id: "ALL", label: "الكل" },
  { id: "LEAD_MAGNET", label: "مجاني 🎁" },
  { id: "BUNDLE", label: "باقات مخفضة" },
  { id: "DIGITAL", label: "ملفات رقمية" },
  { id: "COURSE", label: "دورات وعضويات" },
  { id: "LOCKED_MEDIA", label: "محتوى حصري" },
  { id: "TIP", label: "دعم" },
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
