"use client";

import React from "react";
import { Mail, Phone } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { AudienceCustomerDTO } from "../types/crm.types";

interface CrmCustomersTableProps {
  customers: AudienceCustomerDTO[];
  baseCurrencyCode?: string;
  editingId: string | null;
  updatingCustomerId: string | null;
  newTagInput: string;
  onStartEdit: (id: string) => void;
  onNewTagChange: (v: string) => void;
  onAddTag: (c: AudienceCustomerDTO) => void;
  onRemoveTag: (c: AudienceCustomerDTO, tag: string) => void;
}

export function CrmCustomersTable({
  customers,
  baseCurrencyCode,
  editingId,
  updatingCustomerId,
  newTagInput,
  onStartEdit,
  onNewTagChange,
  onAddTag,
  onRemoveTag,
}: CrmCustomersTableProps) {
  const { t, locale } = useTranslation();
  const { baseCurrency, formatPrice } = useUserCurrency();
  const intlLocale = toIntlLocale(locale);
  const sourceCurrency = baseCurrencyCode || baseCurrency.code;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start text-sm">
        <thead className="border-b border-outline-variant/30 text-xs text-on-surface-variant">
          <tr>
            <th className="py-3 px-3">{t("crm.colCustomer")}</th>
            <th className="py-3 px-3">{t("crm.colLtv")}</th>
            <th className="py-3 px-3">{t("crm.colActivity")}</th>
            <th className="py-3 px-3">{t("crm.colTags")}</th>
            <th className="py-3 px-3">{t("crm.colLastInteraction")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {customers.map((c) => (
            <tr key={c.id} className="hover:bg-surface/40">
              <td className="py-3 px-3">
                <div className="font-semibold text-on-surface">{c.name || t("crm.unnamedCustomer")}</div>
                <div className="flex items-center gap-3 text-xs text-on-surface-variant mt-0.5">
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Mail className="w-3 h-3" /> {c.email}
                  </span>
                  {c.phone && (
                    <span className="inline-flex items-center gap-1" dir="ltr">
                      <Phone className="w-3 h-3" /> {c.phone}
                    </span>
                  )}
                </div>
              </td>
              <td className="py-3 px-3 font-bold text-emerald-400 font-mono">
                {formatPrice(c.totalSpent, sourceCurrency)}
              </td>
              <td className="py-3 px-3 text-xs text-on-surface-variant">
                {t("crm.activitySummary", { orders: c.ordersCount, bookings: c.bookingsCount })}
              </td>
              <td className="py-3 px-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onRemoveTag(c, tag)}
                      title={t("crm.removeTagTitle")}
                      className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary text-[11px] font-semibold hover:bg-rose-500/15 hover:text-rose-400 transition"
                    >
                      {tag} ×
                    </button>
                  ))}
                  {editingId === c.id ? (
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={newTagInput}
                        onChange={(e) => onNewTagChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            onAddTag(c);
                          }
                        }}
                        placeholder={t("crm.tagPlaceholder")}
                        className="w-20 px-2 py-0.5 text-xs rounded-lg bg-surface border border-primary/50"
                      />
                      <button
                        type="button"
                        disabled={updatingCustomerId === c.id}
                        onClick={() => onAddTag(c)}
                        className="px-2 py-0.5 rounded-lg bg-primary text-on-primary text-[11px] disabled:opacity-50"
                      >
                        {t("common.save")}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartEdit(c.id)}
                      className="px-2 py-0.5 rounded-lg border border-dashed border-outline-variant/60 text-[11px] text-on-surface-variant hover:border-primary"
                    >
                      {t("crm.addTagBtn")}
                    </button>
                  )}
                </div>
              </td>
              <td className="py-3 px-3 text-xs text-on-surface-variant">
                {new Date(c.lastInteractionAt).toLocaleDateString(intlLocale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
