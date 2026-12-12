"use client";

import React from "react";
import { Receipt } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import type { CreatorOrderRowDTO } from "../types/orders.types";

const PAID_BADGE_SET = new Set(["PAID", "DELIVERED", "COMPLETED"]);

interface CreatorOrdersTableProps {
  totalOrdersCount: number;
  filteredCount: number;
  visibleCount: number;
  displayedOrders: CreatorOrderRowDTO[];
  onShowMore: () => void;
  onSelectReceipt: (orderId: string) => void;
}

/** Paginated creator digital orders table with status badges and receipt modal triggers. */
export function CreatorOrdersTable({
  totalOrdersCount,
  filteredCount,
  visibleCount,
  displayedOrders,
  onShowMore,
  onSelectReceipt,
}: CreatorOrdersTableProps) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 overflow-hidden">
      {filteredCount === 0 ? (
        <div className="p-10 text-center text-xs text-on-surface-variant">
          {totalOrdersCount === 0 ? t("store.noOrdersYet") : t("store.noMatchingOrders")}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-surface-container text-on-surface-variant border-b border-outline-variant/20">
              <tr>
                <th className="p-3 font-bold">{t("store.colProduct")}</th>
                <th className="p-3 font-bold">{t("store.colBuyer")}</th>
                <th className="p-3 font-bold">{t("store.colAmount")}</th>
                <th className="p-3 font-bold">{t("store.colNet")}</th>
                <th className="p-3 font-bold">{t("store.colGateway")}</th>
                <th className="p-3 font-bold">{t("store.colStatus")}</th>
                <th className="p-3 font-bold">{t("store.colDate")}</th>
                <th className="p-3 font-bold">{t("store.colReceipt")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {displayedOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-surface-container/40">
                  <td className="p-3 font-bold text-on-surface">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>{ord.productTitle}</span>
                      {ord.isOrderBump && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[10px]">
                          Order Bump
                        </span>
                      )}
                      {ord.affiliateCode && (
                        <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono">
                          Ref: {ord.affiliateCode}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3 text-on-surface-variant font-mono" dir="ltr">{ord.buyerEmail}</td>
                  <td className="p-3 font-mono font-bold text-on-surface">{ord.amount} {ord.currency}</td>
                  <td className="p-3 font-mono text-emerald-500 font-bold">{ord.creatorNetAmount} {ord.currency}</td>
                  <td className="p-3 font-mono text-on-surface-variant">
                    {ord.gatewayCode || "-"} {ord.isSandbox ? t("store.sandboxTag") : ""}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        PAID_BADGE_SET.has(ord.status) ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="p-3 text-on-surface-variant font-mono">
                    {new Date(ord.createdAt).toLocaleDateString(intlLocale)}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => onSelectReceipt(ord.id)}
                      className="px-2 py-1 rounded-lg bg-primary/15 text-primary font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Receipt className="w-3 h-3" />
                      <span>{t("store.invoiceBtn")}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredCount > visibleCount && (
            <div className="p-3 border-t border-outline-variant/20 text-center">
              <button
                type="button"
                onClick={onShowMore}
                className="px-4 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-bold text-primary cursor-pointer"
              >
                {t("store.showMore", { count: filteredCount - visibleCount })}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
