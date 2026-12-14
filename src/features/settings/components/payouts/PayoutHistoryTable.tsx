"use client";

import React from "react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { PayoutRequestDTO } from "../../types/settings-billing.types";

interface PayoutHistoryTableProps {
  history: PayoutRequestDTO[];
}

export function PayoutHistoryTable({ history }: PayoutHistoryTableProps) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "TRANSFERRED":
        return <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">{t("settings.payoutTransferred")}</span>;
      case "APPROVED":
        return <span className="px-2 py-0.5 rounded-full bg-secondary/20 text-secondary text-[10px] font-bold">{t("settings.payoutApproved")}</span>;
      case "REJECTED":
        return <span className="px-2 py-0.5 rounded-full bg-error/20 text-error text-[10px] font-bold">{t("settings.payoutRejected")}</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[10px] font-bold">{t("settings.payoutUnderReview")}</span>;
    }
  };

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-4 shadow-xl border border-outline-variant/30">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div>
          <h3 className="font-bold text-on-surface text-base">{t("settings.payoutHistoryTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.payoutHistorySubtitle")}</p>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="py-6 text-center text-xs text-on-surface-variant">{t("settings.payoutHistoryEmpty")}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-outline-variant/20 text-on-surface-variant">
                <th className="pb-3 font-semibold">{t("settings.payoutColDate")}</th>
                <th className="pb-3 font-semibold">{t("settings.payoutColAmount")}</th>
                <th className="pb-3 font-semibold">{t("settings.payoutColCurrency")}</th>
                <th className="pb-3 font-semibold">{t("settings.payoutColStatus")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {history.map((req) => (
                <tr key={req.id} className="hover:bg-surface-container/50 transition">
                  <td className="py-3 text-on-surface font-mono">{new Date(req.requestedAt).toLocaleDateString(intlLocale)}</td>
                  <td className="py-3 font-mono font-bold text-on-surface">{req.amount.toFixed(2)}</td>
                  <td className="py-3 text-on-surface-variant">{req.currency}</td>
                  <td className="py-3">{getStatusBadge(req.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
