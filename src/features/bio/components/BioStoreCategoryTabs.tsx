"use client";

import React from "react";
import { Globe, Search, ShoppingBag } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { STORE_CATEGORY_TABS, type StoreCategoryFilter } from "../utils/store-filter";

const FALLBACK_DISPLAY_CURRENCIES = ["USD", "SAR", "AED", "KWD", "QAR", "EGP", "EUR"];

interface BioStoreCategoryTabsProps {
  activeCategory: StoreCategoryFilter;
  onCategoryChange: (category: StoreCategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  showSearch: boolean;
  availableTypes: Set<string>;
  displayCurrency: string;
  onCurrencyChange: (currency: string) => void;
  accentColor?: string;
}

export function BioStoreCategoryTabs({
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  showSearch,
  availableTypes,
  displayCurrency,
  onCurrencyChange,
  accentColor = "#4edea3",
}: BioStoreCategoryTabsProps) {
  const { t } = useTranslation();
  const { currencies: globalCurrencies } = useUserCurrency();
  const currencyOptions =
    globalCurrencies.length > 0
      ? globalCurrencies.map((c) => c.code)
      : FALLBACK_DISPLAY_CURRENCIES;
  const visibleTabs = STORE_CATEGORY_TABS.filter((tab) => {
    if (tab.id === "ALL") return true;
    if (tab.id === "COURSE") return availableTypes.has("COURSE") || availableTypes.has("MEMBERSHIP");
    return availableTypes.has(tab.id);
  });

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1 gap-2">
        <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
          <ShoppingBag className="w-3.5 h-3.5" style={{ color: accentColor }} />
          <span>{t("bio.storeHeader")}</span>
        </span>
        <div className="flex items-center gap-1 text-[11px] bg-surface-container/60 border border-outline-variant/30 rounded-lg px-2 py-0.5">
          <Globe className="w-3 h-3 text-primary" />
          <select
            aria-label={t("bio.storeCurrencyLabel")}
            value={displayCurrency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            className="bg-transparent text-on-surface font-mono font-bold focus:outline-none cursor-pointer"
          >
            {currencyOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {showSearch && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label={t("bio.storeSearchPlaceholder")}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("bio.storeSearchPlaceholder")}
            className="w-full ps-8 pe-3 py-1.5 rounded-xl bg-surface-container/60 border border-outline-variant/30 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary/60"
          />
        </div>
      )}

      {visibleTabs.length > 2 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {visibleTabs.map((tab) => {
            const isSelected = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCategoryChange(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition border cursor-pointer ${
                  isSelected
                    ? `${getAccentContrastTextClass(accentColor)} border-transparent shadow-sm`
                    : "bg-surface-container/50 text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
                }`}
                style={isSelected ? { backgroundColor: accentColor } : undefined}
              >
                {t(`bio.storeTabs.${tab.id}`)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
