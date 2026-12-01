"use client";

import React, { useEffect, useState, useMemo } from "react";
import QRCode from "qrcode";
import { Wifi, Copy, Check, ExternalLink, Smartphone, Globe, Laptop, AlertTriangle, QrCode } from "lucide-react";
import { AppCard, AppButton } from "@/shared/ui";

interface NfcWriterBoxProps {
  nfcTapUrl: string;
}

type UrlMode = "prod" | "current";

export function NfcWriterBox({ nfcTapUrl }: NfcWriterBoxProps) {
  const [webNfcSupported, setWebNfcSupported] = useState(false);
  const [nfcWriteState, setNfcWriteState] = useState<"idle" | "writing" | "done" | "error">("idle");
  const [nfcWriteMsg, setNfcWriteMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [urlMode, setUrlMode] = useState<UrlMode>("prod");
  const [clientOrigin, setClientOrigin] = useState<string>("");
  const [showMobileHandoffQr, setShowMobileHandoffQr] = useState(false);
  const [handoffQrUrl, setHandoffQrUrl] = useState<string>("");

  useEffect(() => {
    setWebNfcSupported(typeof window !== "undefined" && "NDEFReader" in window);
    if (typeof window !== "undefined") {
      setClientOrigin(window.location.origin);
    }
  }, []);

  const parsedServerTap = useMemo(() => {
    try {
      const u = new URL(nfcTapUrl);
      return { origin: u.origin, path: `${u.pathname}${u.search}` };
    } catch {
      return { origin: "", path: nfcTapUrl };
    }
  }, [nfcTapUrl]);

  const effectiveTapUrl = useMemo(() => {
    if (urlMode === "prod") {
      const base = (
        process.env.NEXT_PUBLIC_APP_URL ||
        parsedServerTap.origin ||
        clientOrigin ||
        "https://anlinks.dev"
      ).replace(/\/$/, "");
      return `${base}${parsedServerTap.path}`;
    }
    if (clientOrigin) {
      return `${clientOrigin}${parsedServerTap.path}`;
    }
    return nfcTapUrl;
  }, [urlMode, clientOrigin, parsedServerTap, nfcTapUrl]);

  const isUnsafeLocalOrigin = useMemo(() => {
    return /^http:\/\/|^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(
      effectiveTapUrl
    );
  }, [effectiveTapUrl]);

  const ndefByteSize = useMemo(() => {
    // NDEF URI record overhead (~5 bytes) + stripped https:// prefix when compacting
    return new TextEncoder().encode(effectiveTapUrl).length + 5;
  }, [effectiveTapUrl]);

  useEffect(() => {
    if (!showMobileHandoffQr || typeof window === "undefined") return;
    let active = true;
    const programmerUrl = `${window.location.origin}/dashboard/nfc-card`;
    QRCode.toDataURL(programmerUrl, { width: 180, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setHandoffQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showMobileHandoffQr]);

  const handleCopyTapUrl = async () => {
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(effectiveTapUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
      setCopyError("تعذر النسخ التلقائي — يرجى نسخ الرابط يدوياً من المربع.");
    }
  };

  const handleWriteNfcTag = async () => {
    if (!webNfcSupported) return;
    setNfcWriteState("writing");
    setNfcWriteMsg("قرّب شريحة NFC الفارغة من ظهر الهاتف الآن...");
    try {
      const NdefCtor = (
        window as unknown as {
          NDEFReader: new () => { write: (msg: unknown) => Promise<void> };
        }
      ).NDEFReader;
      const ndef = new NdefCtor();
      await ndef.write({ records: [{ recordType: "url", data: effectiveTapUrl }] });
      setNfcWriteState("done");
      setNfcWriteMsg("تمت كتابة رابط بطاقتك على شريحة NFC بنجاح!");
    } catch (err) {
      setNfcWriteState("error");
      setNfcWriteMsg(
        err instanceof Error ? err.message : "تعذر الكتابة على الشريحة. تأكد من تفعيل NFC في الجهاز."
      );
    }
  };

  return (
    <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Wifi className="w-4 h-4 text-primary rotate-90" />
          <h3 className="text-sm font-bold text-on-surface">رابط البرمجة والكتابة على شريحة NFC</h3>
        </div>

        {/* Origin Selector */}
        <div className="inline-flex p-1 rounded-xl bg-surface-container border border-outline-variant/25 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setUrlMode("prod")}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              urlMode === "prod"
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
            title="رابط الإنتاج الرسمي الجاهز لطباعة وبرمجة البطاقات"
          >
            <Globe className="w-3 h-3" />
            <span>النطاق الرسمي</span>
          </button>
          <button
            type="button"
            onClick={() => setUrlMode("current")}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              urlMode === "current"
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
            title="رابط المتصفح الحالي أو الشبكة المحلية للتجربة"
          >
            <Laptop className="w-3 h-3" />
            <span>المعاينة الحالية</span>
          </button>
        </div>
      </div>

      {isUnsafeLocalOrigin && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            تحذير: الرابط الحالي محلي ({effectiveTapUrl.split("/nfc")[0]}). لا تبرمج به شرائح فيزيائية دائمة قبل ضبط نطاق الإنتاج.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <code
          className="flex-1 min-w-0 text-xs font-mono bg-surface-container px-3 py-2 rounded-xl text-primary truncate border border-outline-variant/25"
          dir="ltr"
        >
          {effectiveTapUrl}
        </code>
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCopyTapUrl()}
          leftIcon={copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        >
          {copiedUrl ? "تم النسخ" : "نسخ الرابط"}
        </AppButton>
        <a
          href={effectiveTapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container text-xs font-semibold text-on-surface transition"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>اختبار</span>
        </a>
      </div>

      {copyError && <p className="text-[11px] text-error font-semibold">{copyError}</p>}

      <div className="flex items-center justify-between text-[11px] text-on-surface-variant px-1">
        <span>حجم حزمة NDEF التقديري: <strong className="font-mono text-on-surface">{ndefByteSize} bytes</strong></span>
        <span className={ndefByteSize > 137 ? "text-amber-400 font-bold" : "text-emerald-400"}>
          {ndefByteSize > 137 ? "يتجاوز سعة NTAG213 (استخدم NTAG215)" : "متوافق مع NTAG213 / 215 / 216"}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container border border-outline-variant/20">
        <div className="flex items-center gap-2.5 text-xs text-on-surface-variant">
          <Smartphone className="w-4 h-4 text-primary shrink-0" />
          <span>
            {webNfcSupported
              ? "متصفحك يدعم الكتابة المباشرة على شرائح NFC (Web NFC)."
              : "للكتابة على الشريحة: استخدم Chrome على أندرويد (iOS لا يدعم الكتابة من المتصفح) أو انسخ الرابط لتطبيق NFC Tools."}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!webNfcSupported && (
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowMobileHandoffQr((v) => !v)}
              leftIcon={<QrCode className="w-3.5 h-3.5" />}
            >
              فتح على أندرويد
            </AppButton>
          )}
          <AppButton
            type="button"
            variant="primary"
            size="sm"
            disabled={!webNfcSupported || nfcWriteState === "writing"}
            onClick={() => void handleWriteNfcTag()}
          >
            {nfcWriteState === "writing" ? "جاري الانتظار..." : "كتابة على الشريحة"}
          </AppButton>
        </div>
      </div>

      {showMobileHandoffQr && handoffQrUrl && (
        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/25 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={handoffQrUrl} alt="QR لفتح الاستوديو على أندرويد" className="w-20 h-20 rounded-lg bg-white p-1" />
          <div className="text-xs text-on-surface-variant space-y-1">
            <div className="font-bold text-on-surface">امسح الكود بهاتف أندرويد</div>
            <p>سيفتح هذا الاستوديو مباشرة داخل Chrome على أندرويد لتتمكن من برمجة الشريحة عبر Web NFC.</p>
          </div>
        </div>
      )}

      {nfcWriteMsg && (
        <p className={`text-xs font-semibold ${nfcWriteState === "error" ? "text-error" : "text-primary"}`}>
          {nfcWriteMsg}
        </p>
      )}
    </AppCard>
  );
}
