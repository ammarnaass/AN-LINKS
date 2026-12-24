import type { FinancialOverviewStats } from "../../types/admin.types";
import {
  fetchFinancialOverview,
  fetchAdminGateways,
  fetchAdminPlans,
  fetchAdminCurrencies,
  fetchAdminCoupons,
  fetchAdminTransactions,
} from "../../services/admin-financials.client";

export type FinancialRefreshTaskKey =
  | "overview"
  | "gateways"
  | "plans"
  | "currencies"
  | "coupons"
  | "transactions";

/** Builds and settles parallel admin financial tab data requests. */
export async function runFinancialSliceRefresh(opts: {
  sliceOnly: boolean;
  skipOverview: boolean;
  activeSubTab: string;
}) {
  const { sliceOnly, skipOverview, activeSubTab } = opts;
  const tasks: Array<{ key: FinancialRefreshTaskKey; promise: Promise<unknown> }> = [];
  if (!skipOverview) tasks.push({ key: "overview", promise: fetchFinancialOverview() });
  if (!sliceOnly || activeSubTab === "gateways") tasks.push({ key: "gateways", promise: fetchAdminGateways() });
  if (!sliceOnly || activeSubTab === "plans" || activeSubTab === "quotas" || activeSubTab === "coupons" || activeSubTab === "subscribers") {
    tasks.push({ key: "plans", promise: fetchAdminPlans() });
  }
  if (!sliceOnly || activeSubTab === "currencies" || activeSubTab === "plans" || activeSubTab === "coupons" || activeSubTab === "subscribers") {
    tasks.push({ key: "currencies", promise: fetchAdminCurrencies() });
  }
  if (!sliceOnly || activeSubTab === "coupons") tasks.push({ key: "coupons", promise: fetchAdminCoupons() });
  if (!sliceOnly || activeSubTab === "transactions") tasks.push({ key: "transactions", promise: fetchAdminTransactions() });

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));
  const values: Partial<Record<FinancialRefreshTaskKey, unknown>> = {};
  const rejected: PromiseRejectedResult[] = [];
  settled.forEach((res, idx) => {
    if (res.status === "rejected") rejected.push(res);
    else values[tasks[idx].key] = res.value;
  });
  return { values: values as Partial<Record<FinancialRefreshTaskKey, unknown>> & { overview?: FinancialOverviewStats }, rejected };
}
