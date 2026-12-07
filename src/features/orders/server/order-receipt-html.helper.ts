import { escapeHtml } from "@/shared/lib/html-escape";
import { getDirection, toIntlLocale } from "@/shared/i18n/utils/direction";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { CreatorOrderReceipt } from "./order-receipt.service";

export function renderBuyerOrderReceiptHtml(receipt: CreatorOrderReceipt, locale: Locale = "ar"): string {
  const dir = getDirection(locale);
  const intl = toIntlLocale(locale);
  const issued = new Date(receipt.issuedAt).toLocaleString(intl);
  const labels = {
    ar: {
      title: "فاتورة ضريبية مبسطة | AN LINKS",
      seller: "البائع",
      vat: "الرقم الضريبي",
      product: "المنتج",
      buyer: "البريد الإلكتروني",
      subtotal: "المبلغ قبل الضريبة",
      tax: "ضريبة القيمة المضافة",
      total: "الإجمالي شامل الضريبة",
      issued: "تاريخ الإصدار",
      orderNo: "رقم الطلب",
      print: "طباعة / حفظ PDF",
    },
    en: {
      title: "Simplified Tax Receipt | AN LINKS",
      seller: "Seller",
      vat: "VAT Number",
      product: "Product",
      buyer: "Buyer Email",
      subtotal: "Subtotal",
      tax: "VAT",
      total: "Total",
      issued: "Issued At",
      orderNo: "Order ID",
      print: "Print / Save PDF",
    },
    fr: {
      title: "Reçu fiscal simplifié | AN LINKS",
      seller: "Vendeur",
      vat: "N° TVA",
      product: "Produit",
      buyer: "E-mail acheteur",
      subtotal: "Sous-total",
      tax: "TVA",
      total: "Total TTC",
      issued: "Date d'émission",
      orderNo: "N° de commande",
      print: "Imprimer / Enregistrer PDF",
    },
  }[locale];

  const qrRow = receipt.zatcaQr
    ? `<p style="font-size:11px;word-break:break-all;color:#64748b;margin-top:12px;">ZATCA TLV: <span dir="ltr">${escapeHtml(receipt.zatcaQr)}</span></p>`
    : "";

  return `<!DOCTYPE html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${labels.title}</title></head><body style="margin:0;background:#0f172a;color:#0f172a;font-family:system-ui,sans-serif;padding:24px;"><div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,.25);"><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px;"><h1 style="font-size:18px;margin:0;">${labels.title}</h1><button onclick="window.print()" style="background:#10b981;color:#052e16;border:none;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer;">${labels.print}</button></div><table style="width:100%;border-collapse:collapse;font-size:14px;"><tr><td style="padding:6px 0;color:#64748b;">${labels.orderNo}</td><td style="padding:6px 0;font-weight:700;" dir="ltr">${escapeHtml(receipt.orderId)}</td></tr><tr><td style="padding:6px 0;color:#64748b;">${labels.seller}</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(receipt.sellerName)}</td></tr>${receipt.vatNumber ? `<tr><td style="padding:6px 0;color:#64748b;">${labels.vat}</td><td style="padding:6px 0;" dir="ltr">${escapeHtml(receipt.vatNumber)}</td></tr>` : ""}<tr><td style="padding:6px 0;color:#64748b;">${labels.product}</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(receipt.productTitle)}</td></tr><tr><td style="padding:6px 0;color:#64748b;">${labels.buyer}</td><td style="padding:6px 0;" dir="ltr">${escapeHtml(receipt.buyerEmail)}</td></tr><tr><td style="padding:6px 0;color:#64748b;">${labels.issued}</td><td style="padding:6px 0;">${escapeHtml(issued)}</td></tr><tr><td style="padding:6px 0;color:#64748b;">${labels.subtotal}</td><td style="padding:6px 0;">${receipt.subtotal.toFixed(2)} ${escapeHtml(receipt.currency)}</td></tr><tr><td style="padding:6px 0;color:#64748b;">${labels.tax}</td><td style="padding:6px 0;">${receipt.taxAmount.toFixed(2)} ${escapeHtml(receipt.currency)}</td></tr><tr style="border-top:2px solid #0f172a;"><td style="padding:10px 0;font-weight:800;">${labels.total}</td><td style="padding:10px 0;font-weight:800;">${receipt.totalWithVat.toFixed(2)} ${escapeHtml(receipt.currency)}</td></tr></table>${qrRow}</div></body></html>`;
}
