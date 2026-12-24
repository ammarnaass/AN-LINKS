"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  AdminCurrencyItem,
  AdminGrantSubscriptionPayload,
  AdminManualPaymentPayload,
  AdminPatchSubscriptionPayload,
  AdminSubscriptionPlanItem,
  AdminUserSubscriptionItem,
  AdminUserSubscriptionSummary,
} from "../../types/admin.types";
import {
  assignOrPayUserSubscription,
  fetchAdminCurrencies,
  fetchAdminPlans,
  fetchAdminSubscribers,
  patchUserSubscription,
} from "../../services/admin-financials.client";

/** Manage paginated subscriber list queries and instant row updates for the admin Subscribers tab. */
export function useAdminSubscribers() {
  const [items, setItems] = useState<AdminUserSubscriptionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [planSlug, setPlanSlug] = useState("");
  const [source, setSource] = useState("");

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const query = {
      search: search || undefined,
      planSlug: planSlug || undefined,
      source: source || undefined,
    };
    try {
      const res = await fetchAdminSubscribers(query);
      setItems(res.items || []);
    } catch (firstErr) {
      try {
        await new Promise((r) => setTimeout(r, 900));
        const retryRes = await fetchAdminSubscribers(query);
        setItems(retryRes.items || []);
      } catch (err) {
        setItems([]);
        const msg = err instanceof Error ? err.message : firstErr instanceof Error ? firstErr.message : "Failed to load subscribers";
        setError(msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [search, planSlug, source]);

  useEffect(() => {
    const timer = setTimeout(() => { void reload(); }, 250);
    return () => clearTimeout(timer);
  }, [reload]);

  const applyUpdatedSummary = useCallback((userId: string, nextSub: AdminUserSubscriptionSummary) => {
    setItems((prev) => prev.map((row) => (row.userId === userId ? { ...row, subscription: nextSub } : row)));
  }, []);

  return {
    items,
    isLoading,
    error,
    search,
    setSearch,
    planSlug,
    setPlanSlug,
    source,
    setSource,
    reload,
    applyUpdatedSummary,
  };
}

/** Lazily loads active plan and currency catalogs on demand for user subscription modals. */
export function useAdminSubscriptionCatalog() {
  const [plans, setPlans] = useState<AdminSubscriptionPlanItem[]>([]);
  const [currencies, setCurrencies] = useState<AdminCurrencyItem[]>([]);

  const ensureLoaded = useCallback(async () => {
    if (plans.length > 0) return;
    try {
      const [p, c] = await Promise.all([fetchAdminPlans(), fetchAdminCurrencies()]);
      setPlans(p);
      setCurrencies(c);
    } catch {
      // Catalog remains empty if offline; caller handles gracefully
    }
  }, [plans.length]);

  return { plans, currencies, ensureLoaded };
}

/** Provides mutation wrappers for granting, manually billing, or patching a user subscription. */
export function useUserSubscriptionActions() {
  const [isBusy, setIsBusy] = useState(false);

  const assignOrPay = useCallback(
    async (userId: string, payload: AdminGrantSubscriptionPayload | AdminManualPaymentPayload) => {
      setIsBusy(true);
      try {
        return await assignOrPayUserSubscription(userId, payload);
      } finally {
        setIsBusy(false);
      }
    },
    []
  );

  const patchSubscription = useCallback(
    async (userId: string, payload: AdminPatchSubscriptionPayload) => {
      setIsBusy(true);
      try {
        return await patchUserSubscription(userId, payload);
      } finally {
        setIsBusy(false);
      }
    },
    []
  );

  return { isBusy, assignOrPay, patchSubscription };
}
