"use client";

import React from "react";
import { AppCard, AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Search, Filter } from "lucide-react";

export interface InvoicesFilterBarProps {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  gatewayFilter: string;
  onGatewayFilterChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isLoading?: boolean;
}

const STATUS_KEYS = ["all", "PAID", "PENDING", "REFUNDED", "FAILED"] as const;
const GW_KEYS = ["all", "mada", "apple_pay", "visa_mastercard", "stc_pay", "tamara", "tabby", "stripe", "paypal", "fawry"] as const;

export function InvoicesFilterBar({
  searchTerm, onSearchTermChange, statusFilter, onStatusFilterChange,
  gatewayFilter, onGatewayFilterChange, onSubmit, isLoading = false,
}: InvoicesFilterBarProps) {
  const { t } = useTranslation();

  return (
    <AppCard className="p-4 bg-surface-container-low border-outline-variant/30 shadow-sm">
      <form onSubmit={onSubmit} className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex-1 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder={t("admin.financials.invoices.searchPlaceholder")}
              value={searchTerm}
              onChange={(e) => onSearchTermChange(e.target.value)}
              className="w-full px-3.5 py-2 pe-9 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary"
            />
            <Search className="w-4 h-4 text-on-surface-variant absolute end-3 top-1/2 -translate-y-1/2" />
          </div>

          <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value)} className="px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary">
            {STATUS_KEYS.map((k) => <option key={k} value={k}>{t(`admin.financials.invoices.statuses.${k}`)}</option>)}
          </select>

          <select value={gatewayFilter} onChange={(e) => onGatewayFilterChange(e.target.value)} className="px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary">
            {GW_KEYS.map((k) => <option key={k} value={k}>{t(`admin.financials.invoices.gateways.${k}`)}</option>)}
          </select>
        </div>

        <AppButton type="submit" variant="primary" size="sm" isLoading={isLoading} leftIcon={<Filter className="w-3.5 h-3.5" />}>
          {t("admin.financials.invoices.filterBtn")}
        </AppButton>
      </form>
    </AppCard>
  );
}
