"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { FinancialOverviewStats } from "../types/admin.types";
import {
  fetchFinancialOverview,
  fetchAdminGateways,
  fetchAdminPlans,
  fetchAdminCurrencies,
  fetchAdminCoupons,
  fetchAdminTransactions,
} from "../services/admin-financials.client";
import {
  useFinancialsGateways,
  useFinancialsPlans,
  useFinancialsCurrencies,
  useFinancialsCoupons,
  useFinancialsTransactions,
} from "./financials";
import type { FinancialFeedback, FinancialActionCallbacks } from "./financials";

export type FinancialSubTab =
  | "gateways"
  | "plans"
  | "quotas"
  | "currencies"
  | "coupons"
  | "transactions";

export type { FinancialFeedback, FinancialActionCallbacks };

export interface UseAdminFinancialsOptions {
  sliceOnly?: boolean;
  skipOverview?: boolean;
  skipInitialFetch?: boolean;
}

export function useAdminFinancials(
  initialSubTab: FinancialSubTab = "gateways",
  options: UseAdminFinancialsOptions = {}
) {
  const { sliceOnly = false, skipOverview = false, skipInitialFetch = false } = options;
  const [activeSubTab, setActiveSubTab] = useState<FinancialSubTab>(initialSubTab);
  const [overview, setOverview] = useState<FinancialOverviewStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!skipInitialFetch);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FinancialFeedback | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const clearFeedback = useCallback(() => setFeedback(null), []);
  const callbacks = useMemo<FinancialActionCallbacks>(
    () => ({ setIsSaving, setError, setFeedback }),
    []
  );

  const { gateways, setGateways, toggleGateway, updateGatewayConfig } = useFinancialsGateways(callbacks);
  const { plans, setPlans, savePlan, deletePlan, saveQuotas } = useFinancialsPlans(callbacks);
  const { currencies, setCurrencies, saveCurrency, addCurrency, syncRates } = useFinancialsCurrencies(callbacks);
  const { coupons, setCoupons, createCoupon, toggleCoupon, deleteCoupon } = useFinancialsCoupons(callbacks);
  const { transactions, setTransactions, filterTransactions } = useFinancialsTransactions(callbacks);

  const refreshData = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);

    const loadOverview = !skipOverview;
    const loadGateways = !sliceOnly || activeSubTab === "gateways";
    const loadPlans =
      !sliceOnly || activeSubTab === "plans" || activeSubTab === "quotas" || activeSubTab === "coupons";
    const loadCurrencies = !sliceOnly || activeSubTab === "currencies";
    const loadCoupons = !sliceOnly || activeSubTab === "coupons";
    const loadTransactions = !sliceOnly || activeSubTab === "transactions";

    try {
      const tasks: Array<{ key: string; promise: Promise<unknown> }> = [];
      if (loadOverview) tasks.push({ key: "overview", promise: fetchFinancialOverview() });
      if (loadGateways) tasks.push({ key: "gateways", promise: fetchAdminGateways() });
      if (loadPlans) tasks.push({ key: "plans", promise: fetchAdminPlans() });
      if (loadCurrencies) tasks.push({ key: "currencies", promise: fetchAdminCurrencies() });
      if (loadCoupons) tasks.push({ key: "coupons", promise: fetchAdminCoupons() });
      if (loadTransactions) tasks.push({ key: "transactions", promise: fetchAdminTransactions() });

      const settled = await Promise.allSettled(tasks.map((t) => t.promise));
      if (!isMountedRef.current) return;

      const rejected: PromiseRejectedResult[] = [];
      settled.forEach((res, idx) => {
        if (res.status === "rejected") {
          rejected.push(res);
          return;
        }
        const key = tasks[idx].key;
        if (key === "overview") setOverview(res.value as FinancialOverviewStats);
        if (key === "gateways") setGateways(res.value as typeof gateways);
        if (key === "plans") setPlans(res.value as typeof plans);
        if (key === "currencies") setCurrencies(res.value as typeof currencies);
        if (key === "coupons") setCoupons(res.value as typeof coupons);
        if (key === "transactions") setTransactions(res.value as typeof transactions);
      });

      if (rejected.length > 0) {
        const firstError = rejected[0].reason;
        const msg =
          firstError instanceof Error ? firstError.message : "حدث خطأ أثناء تحميل بعض البيانات المالية";
        setError(msg);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : "فشل تحميل البيانات المالية";
      setError(msg);
      setFeedback({ type: "error", message: msg });
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [
    sliceOnly,
    skipOverview,
    activeSubTab,
    setGateways,
    setPlans,
    setCurrencies,
    setCoupons,
    setTransactions,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    if (!skipInitialFetch) {
      void refreshData();
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [refreshData, skipInitialFetch]);

  return {
    activeSubTab,
    setActiveSubTab,
    overview,
    gateways,
    plans,
    currencies,
    coupons,
    transactions,
    isLoading,
    isSaving,
    error,
    feedback,
    clearFeedback,
    setFeedback,
    setError,
    toggleGateway,
    updateGatewayConfig,
    savePlan,
    deletePlan,
    saveQuotas,
    saveCurrency,
    addCurrency,
    syncRates,
    createCoupon,
    toggleCoupon,
    deleteCoupon,
    refreshData,
    filterTransactions,
  };
}
