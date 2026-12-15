import type { MarketingFormState, ProductTypeOption, VaultUploadMeta } from "../types/settings.types";

export interface CreatorDigitalProductRow {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  currency: string;
  productType: string;
  fileUrl?: string | null;
  isActive: boolean;
  salesCount: number;
  isScarcityActive?: boolean;
  isOrderBumpActive?: boolean;
}

export const INITIAL_MARKETING_FORM: MarketingFormState = {
  isScarcityActive: false,
  flashSalePrice: "",
  flashSaleHours: "24",
  stockLimit: "",
  isOrderBumpActive: false,
  orderBumpProductId: "",
  bumpPrice: "",
  bumpHeadline: "",
  pppEnabled: false,
};

/** Builds normalized payload for creating a creator digital product. */
export function buildDigitalProductPayload(params: {
  title: string;
  price: string;
  productType: ProductTypeOption;
  bundleProductIds: string[];
  fileUrl: string;
  vaultMeta: VaultUploadMeta | null;
  marketing: MarketingFormState;
}) {
  const { title, price, productType, bundleProductIds, fileUrl, vaultMeta, marketing } = params;
  const hoursNum = Number(marketing.flashSaleHours);
  const flashSaleEndsAt =
    marketing.isScarcityActive && Number.isFinite(hoursNum) && hoursNum > 0
      ? new Date(Date.now() + hoursNum * 3600_000).toISOString()
      : undefined;

  return {
    title,
    price: productType === "LEAD_MAGNET" ? 0 : Number(price),
    productType,
    bundleProductIds: productType === "BUNDLE" ? bundleProductIds : undefined,
    fileUrl: productType !== "TIP" && productType !== "BUNDLE" ? fileUrl : undefined,
    vaultAssetKey: vaultMeta?.vaultAssetKey,
    vaultFileName: vaultMeta?.vaultFileName,
    vaultContentType: vaultMeta?.vaultContentType,
    isScarcityActive: marketing.isScarcityActive,
    flashSalePrice: marketing.flashSalePrice ? Number(marketing.flashSalePrice) : undefined,
    flashSaleEndsAt,
    stockLimit: marketing.stockLimit ? Number(marketing.stockLimit) : undefined,
    isOrderBumpActive: marketing.isOrderBumpActive,
    orderBumpProductId: marketing.orderBumpProductId || undefined,
    bumpPrice: marketing.bumpPrice ? Number(marketing.bumpPrice) : undefined,
    bumpHeadline: marketing.bumpHeadline || undefined,
    pppEnabled: marketing.pppEnabled,
  };
}
