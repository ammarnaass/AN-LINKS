"use client";

import React, { useEffect, useId, useState } from "react";
import Image from "next/image";
import { X, Printer } from "lucide-react";
import QRCode from "qrcode";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { InvoiceDTO } from "../../types/settings-billing.types";

interface InvoicePrintModalProps {
  invoice: InvoiceDTO | null;
  sellerName?: string;
  vatNumber?: string | null;
  onClose: () => void;
}

export function InvoicePrintModal({
  invoice,
  sellerName,
  vatNumber = null,
  onClose,
}: InvoicePrintModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!invoice?.zatcaQr) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(invoice.zatcaQr, { width: 96, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [invoice?.zatcaQr]);

  useEscapeKey(Boolean(invoice), onClose);
  if (!invoice) return null;

  const resolvedSeller = sellerName || t("common.brand");
  const effectiveVatPct =
    typeof invoice.vatRate === "number"
      ? Math.round(invoice.vatRate * 100)
      : invoice.amountSubtotal > 0 && invoice.taxAmount > 0
        ? Math.round((invoice.taxAmount / Math.max(0.01, invoice.amountSubtotal - invoice.discountAmount)) * 100)
        : 0;

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-surface-container rounded-2xl max-w-lg w-full p-6 space-y-6 border border-outline-variant/30 shadow-2xl relative text-on-surface text-start print:border-none print:shadow-none print:bg-white print:p-0">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20 print:hidden">
          <div className="flex items-center gap-2">
            <h3 id={titleId} className="text-base font-bold text-on-surface">
              {vatNumber ? t("settings.printZatcaTitle") : t("settings.printReceiptTitle")}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
              {invoice.status === "PAID" ? t("settings.printPaidFull") : invoice.status}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t("settings.printBtn")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="print-invoice-sheet space-y-5 bg-white text-neutral-900 p-6 rounded-xl shadow border border-neutral-200 text-xs">
          <div className="flex justify-between items-start border-b border-neutral-200 pb-4">
            <div>
              <h2 className="text-lg font-black tracking-tight text-neutral-900">{resolvedSeller}</h2>
              <p className="text-[11px] text-neutral-500">{t("settings.printCompanySub")}</p>
              {vatNumber && (
                <p className="text-[10px] text-neutral-500 font-mono">
                  {t("settings.printVatNumber", { vat: vatNumber })}
                </p>
              )}
            </div>
            <div className="text-end font-mono text-xs">
              <p className="font-bold text-neutral-900">{invoice.invoiceNumber}</p>
              <p className="text-neutral-500">{new Date(invoice.createdAt).toLocaleDateString(toIntlLocale(locale))}</p>
            </div>
          </div>

          <div className="space-y-2 py-2">
            <div className="flex justify-between font-bold border-b border-neutral-100 pb-1 text-neutral-600">
              <span>{t("settings.printItemHeader")}</span>
              <span>{t("settings.printAmountHeader")}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>{t("settings.printSubLine")}</span>
              <span className="font-mono">{invoice.amountSubtotal.toFixed(2)} {invoice.currency}</span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between py-1 text-emerald-600">
                <span>{t("settings.printDiscountLine")}</span>
                <span className="font-mono">-{invoice.discountAmount.toFixed(2)} {invoice.currency}</span>
              </div>
            )}
            {(effectiveVatPct > 0 || Boolean(vatNumber)) && (
              <div className="flex justify-between py-1 text-neutral-500">
                <span>{t("settings.printVatLine", { pct: effectiveVatPct })}</span>
                <span className="font-mono">{invoice.taxAmount.toFixed(2)} {invoice.currency}</span>
              </div>
            )}
          </div>

          <div className="border-t border-neutral-200 pt-3 flex justify-between items-center text-sm font-black">
            <div>
              <span className="block text-xs text-neutral-500 font-normal">{t("settings.printTotalPaid")}</span>
              <span className="text-base text-neutral-900 font-mono">
                {invoice.amountTotal.toFixed(2)} {invoice.currency}
              </span>
            </div>
            {qrDataUrl && (
              <Image unoptimized width={80} height={80} src={qrDataUrl} alt="ZATCA Phase 1 QR" className="w-20 h-20 border border-neutral-200 rounded p-1" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
