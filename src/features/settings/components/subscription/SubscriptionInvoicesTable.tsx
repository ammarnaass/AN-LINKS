"use client";

import React from "react";
import { FileText } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { InvoiceDTO } from "../../hooks/useSettingsSubscription";

interface SubscriptionInvoicesTableProps {
  invoices: InvoiceDTO[];
  onSelectInvoice: (inv: InvoiceDTO) => void;
}

export function SubscriptionInvoicesTable({
  invoices,
  onSelectInvoice,
}: SubscriptionInvoicesTableProps) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-4 shadow-xl border border-outline-variant/30">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div>
          <h3 className="font-bold text-on-surface text-base">{t("settings.invoicesTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.invoicesSubtitle")}</p>
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="py-6 text-center text-xs text-on-surface-variant">{t("settings.invoicesEmpty")}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-outline-variant/20 text-on-surface-variant">
                <th className="pb-3 font-semibold">{t("settings.invoiceNumberCol")}</th>
                <th className="pb-3 font-semibold">{t("settings.invoiceDateCol")}</th>
                <th className="pb-3 font-semibold">{t("settings.invoiceTotalCol")}</th>
                <th className="pb-3 font-semibold">{t("settings.invoiceStatusCol")}</th>
                <th className="pb-3 font-semibold text-center">{t("settings.invoiceActionCol")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-surface-container/50 transition">
                  <td className="py-3 font-mono font-bold text-primary">{inv.invoiceNumber}</td>
                  <td className="py-3 text-on-surface font-mono">
                    {new Date(inv.createdAt).toLocaleDateString(intlLocale)}
                  </td>
                  <td className="py-3 font-mono font-bold text-on-surface">
                    {inv.amountTotal.toFixed(2)} {inv.currency}
                  </td>
                  <td className="py-3">
                    {inv.status === "PAID" ? (
                      <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
                        {t("settings.invoicePaid")}
                      </span>
                    ) : inv.status === "PENDING" ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                        {t("settings.invoicePending")}
                      </span>
                    ) : inv.status === "REFUNDED" ? (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[10px] font-bold">
                        {t("settings.invoiceRefunded")}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-error/20 text-error text-[10px] font-bold">
                        {t("settings.invoiceFailed")}
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectInvoice(inv)}
                      className="px-3 py-1 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface text-[11px] font-semibold flex items-center gap-1 mx-auto transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t("settings.viewAndPrint")}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
