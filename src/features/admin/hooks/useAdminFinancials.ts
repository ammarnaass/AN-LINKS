"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { FinancialOverviewStats } from "../types/admin.types";
import {
  useFinancialsGateways,
  useFinancialsPlans,
  useFinancialsCurrencies,
  useFinancialsCoupons,
  useFinancialsTransactions,
} from "./financials";
import type { FinancialFeedback, FinancialActionCallbacks } from "./financials";
import { runFinancialSliceRefresh } from "./financials/financials-refresh.helper";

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
    try {
      const { values, rejected } = await runFinancialSliceRefresh({ sliceOnly, skipOverview, activeSubTab });
      if (!isMountedRef.current) return;

      if (values.overview !== undefined) setOverview(values.overview);
      if (values.gateways !== undefined) setGateways(values.gateways as typeof gateways);
      if (values.plans !== undefined) setPlans(values.plans as typeof plans);
      if (values.currencies !== undefined) setCurrencies(values.currencies as typeof currencies);
      if (values.coupons !== undefined) setCoupons(values.coupons as typeof coupons);
      if (values.transactions !== undefined) setTransactions(values.transactions as typeof transactions);

      if (rejected.length > 0) {
        const firstError = rejected[0].reason;
        setError(firstError instanceof Error ? firstError.message : "حدث خطأ أثناء تحميل بعض البيانات المالية");
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : "فشل تحميل البيانات المالية";
      setError(msg);
      setFeedback({ type: "error", message: msg });
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [sliceOnly, skipOverview, activeSubTab, setGateways, setPlans, setCurrencies, setCoupons, setTransactions]);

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
    saveCurrency: async (code: string, input: Parameters<typeof saveCurrency>[1]) => {
      const ok = await saveCurrency(code, input);
      if (ok && input.isBaseCurrency) {
        void refreshData();
      }
      return ok;
    },
    addCurrency: async (input: Parameters<typeof addCurrency>[0]) => {
      const ok = await addCurrency(input);
      if (ok && input.isBaseCurrency) {
        void refreshData();
      }
      return ok;
    },
    syncRates,
    createCoupon,
    toggleCoupon,
    deleteCoupon,
    refreshData,
    filterTransactions,
  };
}
