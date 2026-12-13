import type {
  AdminCurrencyItem,
  UpdateCurrencyInput,
  CreateCurrencyInput,
  SyncRatesResult,
  AdminCouponItem,
  CreateCouponInput,
} from "../types/admin.types";

/** Shared typed JSON fetch wrapper for admin financials API client modules. */
export async function adminFinancialsRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(json?.error || res.statusText || "فشلت العملية");
  }
  if (json && typeof json === "object" && "success" in json && json.success === false) {
    throw new Error(json.error || "فشلت العملية");
  }
  if (json && typeof json === "object" && "data" in json && json.data !== undefined) {
    return json.data as T;
  }
  return json as T;
}

export async function fetchAdminCurrencies(): Promise<AdminCurrencyItem[]> {
  return adminFinancialsRequest<AdminCurrencyItem[]>("/api/admin/financials/currencies", { method: "GET" });
}

export async function updateAdminCurrency(code: string, input: UpdateCurrencyInput): Promise<AdminCurrencyItem> {
  return adminFinancialsRequest<AdminCurrencyItem>("/api/admin/financials/currencies", {
    method: "PUT",
    body: JSON.stringify({ ...input, code }),
  });
}

export async function createAdminCurrency(input: CreateCurrencyInput): Promise<AdminCurrencyItem> {
  return adminFinancialsRequest<AdminCurrencyItem>("/api/admin/financials/currencies", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function syncLiveExchangeRates(): Promise<SyncRatesResult> {
  return adminFinancialsRequest<SyncRatesResult>("/api/admin/financials/currencies/sync", { method: "POST" });
}

export async function fetchAdminCoupons(): Promise<AdminCouponItem[]> {
  return adminFinancialsRequest<AdminCouponItem[]>("/api/admin/financials/coupons", { method: "GET" });
}

export async function createAdminCoupon(input: CreateCouponInput): Promise<AdminCouponItem> {
  return adminFinancialsRequest<AdminCouponItem>("/api/admin/financials/coupons", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function toggleAdminCoupon(id: string, isActive: boolean): Promise<AdminCouponItem> {
  return adminFinancialsRequest<AdminCouponItem>(`/api/admin/financials/coupons/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export async function deleteAdminCoupon(id: string): Promise<{ success: boolean; message?: string }> {
  return adminFinancialsRequest<{ success: boolean; message?: string }>(
    `/api/admin/financials/coupons/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
