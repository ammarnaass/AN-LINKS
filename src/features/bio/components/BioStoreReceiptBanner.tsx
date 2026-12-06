"use client";

import React from "react";
import { CheckCircle2, Download } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface StoreReceiptBannerItem {
  productId: string;
  message: string;
  deliveryUrl?: string | null;
  bumpItems?: { orderId: string; productTitle: string; deliveryUrl?: string | null }[];
  bundleDeliverables?: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[];
}

export function BioStoreReceiptBanner({ receipt }: { receipt: StoreReceiptBannerItem }) {
  const { t } = useTranslation();

  return (
    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{receipt.message}</span>
        </span>
        {receipt.deliveryUrl && (
          <a
            href={receipt.deliveryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 shrink-0"
          >
            <Download className="w-3 h-3" />
            <span>{t("bio.storeDownloadBtn")}</span>
          </a>
        )}
      </div>
      {receipt.bumpItems?.map((b) =>
        b.deliveryUrl ? (
          <div key={b.orderId} className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-500/15">
            <span className="text-[11px] font-semibold">
              {t("bio.storeBumpItemLabel", { title: b.productTitle })}
            </span>
            <a href={b.deliveryUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[10px]">
              {t("bio.storeDownloadBtn")}
            </a>
          </div>
        ) : null
      )}
      {receipt.bundleDeliverables?.map((item) =>
        item.accessUrl ? (
          <div key={item.productId} className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-500/15">
            <span className="text-[11px] font-semibold">📦 {item.productTitle}</span>
            <a href={item.accessUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-bold text-[10px]">
              {t("bio.storeOpenDownloadBtn")}
            </a>
          </div>
        ) : null
      )}
    </div>
  );
}
