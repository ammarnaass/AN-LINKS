"use client";

import React, { useEffect, useState } from "react";
import { X, Truck, CreditCard, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { NfcCarrier, NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";

interface CountryOption {
  code: string;
  labelAr: string;
}

interface NfcOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  cardId?: string;
  baseCardPrice?: number;
  carrierOptions?: NfcCarrierOption[];
  shippingCountries?: CountryOption[];
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

const DEFAULT_CARRIERS: NfcCarrierOption[] = [
  { code: "SMSA", nameAr: "سمسا إكسبريس (SMSA)", nameEn: "SMSA", cost: 28, currency: "SAR", estimatedDays: "2-3 أيام عمل", trackingBaseUrl: "" },
  { code: "ARAMEX", nameAr: "أرامكس (Aramex)", nameEn: "Aramex", cost: 32, currency: "SAR", estimatedDays: "1-2 يوم عمل", trackingBaseUrl: "" },
  { code: "SPL", nameAr: "سبل - البريد السعودي", nameEn: "SPL", cost: 18, currency: "SAR", estimatedDays: "3-5 أيام عمل", trackingBaseUrl: "" },
];

const DEFAULT_COUNTRIES: CountryOption[] = [
  { code: "SA", labelAr: "المملكة العربية السعودية" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة" },
  { code: "KW", labelAr: "دولة الكويت" },
  { code: "BH", labelAr: "مملكة البحرين" },
  { code: "QA", labelAr: "دولة قطر" },
  { code: "OM", labelAr: "سلطنة عُمان" },
];

export function NfcOrderModal({
  isOpen,
  onClose,
  cardId,
  baseCardPrice,
  carrierOptions,
  shippingCountries,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: NfcOrderModalProps) {
  const [recipientName, setRecipientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [country, setCountry] = useState("SA");
  const [city, setCity] = useState("الرياض");
  const [district, setDistrict] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [carrier, setCarrier] = useState<NfcCarrier>("SMSA");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<NfcOrderDTO | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSuccessOrder(null);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const carriers = carrierOptions && carrierOptions.length > 0 ? carrierOptions : DEFAULT_CARRIERS;
  const countries = shippingCountries && shippingCountries.length > 0 ? shippingCountries : DEFAULT_COUNTRIES;
  const selectedCarrier = carriers.find((c) => c.code === carrier) || carriers[0];
  const cardPrice = typeof baseCardPrice === "number" && Number.isFinite(baseCardPrice) ? baseCardPrice : 99;
  const total = cardPrice + selectedCarrier.cost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (isDirty && onSaveBeforeOrder) {
        const savedOk = await onSaveBeforeOrder();
        if (!savedOk) {
          setError("يرجى حفظ تعديلات تصميم البطاقة أولاً قبل تأكيد الطلب");
          return;
        }
      }

      const res = await fetch("/api/nfc-card/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId,
          recipientName,
          phoneNumber,
          country,
          city,
          district,
          streetAddress,
          postalCode,
          carrier,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "تعذر إتمام طلب البطاقة");
        return;
      }
      if (data.pending && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setSuccessOrder(data.order);
      onOrderSuccess?.(data.order);
    } catch {
      setError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface-container rounded-2xl max-w-lg w-full p-6 border border-outline-variant/30 shadow-2xl relative text-on-surface max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          type="button"
          aria-label="إغلاق"
          className="absolute top-4 left-4 p-1 rounded-lg text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {successOrder ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold">تم تأكيد طلب بطاقتك بنجاح!</h3>
            <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
              تم تثبيت لقطة التصميم لحظة الطلب وجاري تجهيز وطباعة بطاقتك الفيزيائية للتوصيل عبر {selectedCarrier.nameAr} إلى {successOrder.city}.
            </p>
            <div className="p-3 bg-surface-container-high rounded-xl text-xs font-mono text-primary">
              رقم الطلب: {successOrder.id}
            </div>
            <button
              onClick={onClose}
              type="button"
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs cursor-pointer"
            >
              إغلاق ومتابعة التتبع
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                <span>طلب بطاقة NFC الفيزيائية الفاخرة</span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                تصلك البطاقة مطبوعة وفق تصميمك الحالي ومبرمجة برابط ملفك الشخصي
              </p>
            </div>

            {isDirty && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>سيتم حفظ تعديلاتك غير المحفوظة تلقائياً وتثبيتها على هذا الطلب قبل الدفع.</span>
              </div>
            )}

            {error && <div className="p-2.5 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">اسم المستلم</label>
                <input
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="محمد العتيبي"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">رقم الجوال للتوصيل</label>
                <input
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">الدولة</label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">المدينة</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="الرياض"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">الحي</label>
                <input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="حي النرجس"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">العنوان الوطني / اسم الشارع ورقم المبنى</label>
                <input
                  required
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="شارع عثمان بن عفان - مبنى 42"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-on-surface-variant">الرمز البريدي</label>
                <input
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="12345"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-primary" />
                <span>شركة الشحن والتوصيل</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {carriers.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCarrier(c.code)}
                    className={`p-2.5 rounded-xl border text-right transition cursor-pointer ${
                      carrier === c.code
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-outline-variant/30 bg-surface-container-high text-on-surface-variant"
                    }`}
                  >
                    <div className="font-bold text-xs">{c.nameEn}</div>
                    <div className="text-[10px] mt-0.5 opacity-80">{c.estimatedDays}</div>
                    <div className="text-xs font-mono font-bold mt-1">{c.cost} ر.س</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5 text-xs">
              <div className="flex justify-between text-on-surface-variant">
                <span>سعر طباعة البطاقة الذكية:</span>
                <span className="font-mono">{cardPrice} ر.س</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>رسوم الشحن والتوصيل ({selectedCarrier.nameEn}):</span>
                <span className="font-mono">{selectedCarrier.cost} ر.س</span>
              </div>
              <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
                <span>الإجمالي (البطاقة + الشحن):</span>
                <span className="font-mono text-primary text-sm">{total} ر.س</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>تأكيد الطلب والدفع</span>}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
