"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import QRCode from "qrcode";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";

interface UseNfcCardStudioOptions {
  onCardLoaded?: (card: NfcCardConfigDTO) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveHandler?: (fn: () => Promise<boolean>) => void;
}

/** Manages NFC card studio fetch, dirty state, live QR generation, and saving. */
export function useNfcCardStudio({
  onCardLoaded,
  onDirtyChange,
  registerSaveHandler,
}: UseNfcCardStudioOptions) {
  const { t } = useTranslation();
  const [card, setCard] = useState<NfcCardConfigDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveQrSvg, setLiveQrSvg] = useState<string>("");
  const [liveQrPng, setLiveQrPng] = useState<string>("");
  const serverQrKeyRef = useRef<string>("");

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty || typeof window === "undefined") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    fetch("/api/nfc-card")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && data.card) {
          setCard(data.card);
          setLiveQrSvg(data.card.qrSvgMarkup);
          setLiveQrPng(data.card.qrPngDataUrl);
          serverQrKeyRef.current = `${data.card.qrScanUrl}|${data.card.qrForeground}|${data.card.qrBackground}`;
          onCardLoaded?.(data.card);
        } else {
          setErrorMsg(t("nfcStudio.loadError"));
        }
      })
      .catch(() => setErrorMsg(t("nfcStudio.networkError")))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qrScanUrl = card?.qrScanUrl;
  const qrForeground = card?.qrForeground;
  const qrBackground = card?.qrBackground;

  useEffect(() => {
    if (!qrScanUrl || !qrForeground || !qrBackground) return;
    const key = `${qrScanUrl}|${qrForeground}|${qrBackground}`;
    if (key === serverQrKeyRef.current) return;

    let active = true;
    Promise.all([
      QRCode.toString(qrScanUrl, {
        type: "svg",
        margin: 1,
        width: 240,
        color: { dark: qrForeground, light: qrBackground },
        errorCorrectionLevel: "Q",
      }),
      QRCode.toDataURL(qrScanUrl, {
        margin: 2,
        width: 512,
        color: { dark: qrForeground, light: qrBackground },
        errorCorrectionLevel: "Q",
      }),
    ])
      .then(([svg, png]) => {
        if (active) {
          setLiveQrSvg(svg);
          setLiveQrPng(png);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrScanUrl, qrForeground, qrBackground]);

  const handlePatch = (patch: UpdateNfcCardInput) => {
    setErrorMsg(null);
    setIsDirty(true);
    setIsSaved(false);
    setCard((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!card) return false;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/nfc-card", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled: card.isEnabled,
          cardTitle: card.cardTitle,
          cardSubtitle: card.cardSubtitle,
          material: card.material,
          orientation: card.orientation,
          accentColor: card.accentColor,
          customBgColor: card.customBgColor,
          customTextColor: card.customTextColor,
          cardShape: card.cardShape,
          cardPattern: card.cardPattern,
          showAvatar: card.showAvatar,
          showNfcIcon: card.showNfcIcon,
          showQrOnBack: card.showQrOnBack,
          showBarcodeOnBack: card.showBarcodeOnBack,
          targetMode: card.targetMode,
          customTargetUrl: card.customTargetUrl,
          vcardPhone: card.vcardPhone,
          vcardEmail: card.vcardEmail,
          vcardCompany: card.vcardCompany,
          qrForeground: card.qrForeground,
          qrBackground: card.qrBackground,
          barcodeValue: card.barcodeValue,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || t("nfcStudio.saveFailed"));
        return false;
      }
      setCard(data.card);
      setLiveQrSvg(data.card.qrSvgMarkup);
      setLiveQrPng(data.card.qrPngDataUrl);
      serverQrKeyRef.current = `${data.card.qrScanUrl}|${data.card.qrForeground}|${data.card.qrBackground}`;
      setIsDirty(false);
      setIsSaved(true);
      onCardLoaded?.(data.card);
      setTimeout(() => setIsSaved(false), 2500);
      return true;
    } catch {
      setErrorMsg(t("nfcStudio.saveNetworkError"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [card, onCardLoaded, t]);

  useEffect(() => {
    registerSaveHandler?.(handleSave);
  }, [registerSaveHandler, handleSave]);

  return {
    card,
    isLoading,
    isSaving,
    isSaved,
    isDirty,
    errorMsg,
    liveQrSvg,
    liveQrPng,
    handlePatch,
    handleSave,
  };
}
