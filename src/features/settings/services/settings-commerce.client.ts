import { fetchJson, postJson, uploadFormData } from "@/shared/lib/api-client";

export interface CouponDto {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
}

export function fetchCreatorCoupons() {
  return fetchJson<{ success?: boolean; coupons?: CouponDto[]; error?: string }>(
    "/api/products/coupons"
  );
}

export function createCreatorCoupon(payload: {
  code: string;
  discountType: string;
  discountValue: number;
  maxUses: number | null;
}) {
  return postJson<{ success?: boolean; coupon?: CouponDto; error?: string }>(
    "/api/products/coupons",
    payload
  );
}

export function deleteCreatorCoupon(id: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/products/coupons?id=${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export function fetchCreatorWebhook() {
  return fetchJson<{
    success?: boolean;
    data?: { url?: string; events?: string[]; secretEncrypted?: string };
    stats?: {
      totalDispatched: number;
      deliveredCount: number;
      failedCount: number;
      successRate: number;
    };
    error?: string;
  }>("/api/settings/webhooks");
}

export function postCreatorWebhookAction(payload: Record<string, unknown>) {
  return postJson<{
    success?: boolean;
    message?: string;
    data?: { secretEncrypted?: string };
    error?: string;
  }>("/api/settings/webhooks", payload);
}

export function fetchTaxSettings() {
  return fetchJson<{ success?: boolean; vatNumber?: string; error?: string }>(
    "/api/settings/tax"
  );
}

export function saveTaxVatNumber(vatNumber: string) {
  return postJson<{ success?: boolean; error?: string }>(
    "/api/settings/tax",
    { vatNumber },
    "PUT"
  );
}

export function fetchCreatorDigitalProducts() {
  return fetchJson<{ success?: boolean; products?: unknown[]; error?: string }>(
    "/api/products"
  );
}

export function createCreatorDigitalProduct(payload: Record<string, unknown>) {
  return postJson<{ success?: boolean; product?: unknown; error?: string }>(
    "/api/products",
    payload
  );
}

export function updateCreatorDigitalProduct(id: string, patch: Record<string, unknown>) {
  return postJson<{ success?: boolean; product?: Record<string, unknown>; error?: string }>(
    `/api/products/${encodeURIComponent(id)}`,
    patch,
    "PATCH"
  );
}

export function deleteCreatorDigitalProduct(id: string) {
  return fetchJson<{ success?: boolean; archived?: boolean; error?: string }>(
    `/api/products/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export function presignVaultUpload(fileName: string, mimeType: string, size: number) {
  return postJson<{
    mode?: string;
    uploadUrl?: string;
    vaultAssetKey?: string;
    vaultFileName?: string;
    vaultContentType?: string;
  }>("/api/products/vault/upload", { mode: "presign", fileName, mimeType, size });
}

export async function putVaultFileToPresignedUrl(
  uploadUrl: string,
  contentType: string,
  file: File
): Promise<boolean> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType || "application/octet-stream" },
    body: file,
  });
  return res.ok;
}

export function uploadVaultFileDirect(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return uploadFormData<{
    success?: boolean;
    vaultAssetKey?: string;
    vaultFileName?: string;
    vaultContentType?: string;
    error?: string;
  }>("/api/products/vault/upload", formData);
}
