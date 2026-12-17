"use client";

import React, { useState } from "react";
import { AdminCurrencyItem, UpdateCurrencyInput, CreateCurrencyInput } from "../../../types/admin.types";
import { AppBadge, CurrencyConverterWidget } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { CurrencyRateModal } from "../modals/CurrencyRateModal";
import { NewCurrencyModal } from "../modals/NewCurrencyModal";
import { CurrenciesTable } from "./currencies/CurrenciesTable";
import { Coins, RefreshCw, Plus } from "lucide-react";

export interface CurrenciesSubTabProps {
  currencies: AdminCurrencyItem[];
  onSaveCurrency: (code: string, input: UpdateCurrencyInput) => Promise<boolean>;
  onAddCurrency?: (input: CreateCurrencyInput) => Promise<boolean>;
  onSyncRates?: () => Promise<boolean>;
  isSaving?: boolean;
  onOpenEditRate?: (currency: AdminCurrencyItem) => void;
}

export function CurrenciesSubTab({
  currencies, onSaveCurrency, onAddCurrency, onSyncRates, isSaving = false, onOpenEditRate,
}: CurrenciesSubTabProps) {
  const { t, locale, direction } = useTranslation();
  const [selectedCurrency, setSelectedCurrency] = useState<AdminCurrencyItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleEditRate = (currency: AdminCurrencyItem) => {
    if (onOpenEditRate) onOpenEditRate(currency);
    else { setSelectedCurrency(currency); setIsModalOpen(true); }
  };

  const handleSync = async () => {
    if (!onSyncRates || isSyncing) return;
    setIsSyncing(true);
    try {
      await onSyncRates();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("admin.financials.currencies.title")}</h3>
          <p className="text-xs text-on-surface-variant">{t("admin.financials.currencies.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onSyncRates && (
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing || isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant/30 transition-all cursor-pointer disabled:opacity-50"
              title={t("admin.financials.currencies.syncTitle")}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-primary ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isSyncing ? t("admin.financials.currencies.syncing") : t("admin.financials.currencies.syncBtn")}</span>
            </button>
          )}

          {onAddCurrency && (
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-on-primary hover:brightness-110 transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("admin.financials.currencies.addBtn")}</span>
            </button>
          )}

          <AppBadge variant="primary" size="sm">
            <Coins className="w-3.5 h-3.5 me-1 inline" />
            {t("admin.financials.currencies.countBadge").replace("{count}", String(currencies.length))}
          </AppBadge>
        </div>
      </div>

      <CurrenciesTable
        currencies={currencies}
        isSaving={isSaving}
        onSaveCurrency={onSaveCurrency}
        onEditRate={handleEditRate}
      />

      {currencies.length > 0 && (
        <CurrencyConverterWidget
          currencies={currencies}
          officialCurrency={currencies.find((c) => c.isBaseCurrency)?.code || "USD"}
        />
      )}

      {!onOpenEditRate && (
        <CurrencyRateModal
          isOpen={isModalOpen}
          currency={selectedCurrency}
          onClose={() => { setIsModalOpen(false); setSelectedCurrency(null); }}
          onSave={onSaveCurrency}
          isSaving={isSaving}
        />
      )}

      {onAddCurrency && (
        <NewCurrencyModal
          isOpen={isNewModalOpen}
          onClose={() => setIsNewModalOpen(false)}
          onAdd={onAddCurrency}
          isSaving={isSaving}
        />
      )}
    </div>
  );
}
