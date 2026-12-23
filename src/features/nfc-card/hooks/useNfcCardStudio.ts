"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { fetchNfcStudioCard, saveNfcStudioCard } from "../services/nfc-card.client";
import { buildNfcCardSavePayload, generateLiveQrAssets } from "../utils/nfc-qr-live.utils";
import { mergeNfcDesignConfig } from "../utils/nfc-design-config.schema";
import { ensurePublicNfcUrl } from "../utils/nfc-origin.utils";

interface UseNfcCardStudioOptions {
  onCardLoaded?: (card: NfcCardConfigDTO) => void;
  onLiveQrChange?: (qrSvg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveHandler?: (fn: () => Promise<boolean>) => void;
}

/** Manages NFC card studio fetch, dirty state, live QR generation, and saving. */
export function useNfcCardStudio({
  onCardLoaded,
  onLiveQrChange,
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
  const tRef = useRef(t);
  tRef.current = t;
  const onCardLoadedRef = useRef(onCardLoaded);
  onCardLoadedRef.current = onCardLoaded;
  const onLiveQrRef = useRef(onLiveQrChange);
  onLiveQrRef.current = onLiveQrChange;

  useEffect(() => {
    onLiveQrRef.current?.(liveQrSvg);
  }, [liveQrSvg]);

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
    fetchNfcStudioCard()
      .then(({ ok, data }) => {
        if (ok && data?.success && data.card) {
          setCard(data.card);
          setLiveQrSvg(data.card.qrSvgMarkup);
          setLiveQrPng(data.card.qrPngDataUrl);
          serverQrKeyRef.current = `${data.card.qrScanUrl}|${data.card.qrForeground}|${data.card.qrBackground}`;
          onCardLoadedRef.current?.(data.card);
        } else {
          setErrorMsg(tRef.current("nfcStudio.loadError"));
        }
      })
      .catch(() => setErrorMsg(tRef.current("nfcStudio.networkError")))
      .finally(() => setIsLoading(false));
  }, []);

  const qrScanUrl = card?.qrScanUrl ? ensurePublicNfcUrl(card.qrScanUrl) : undefined;
  const qrForeground = card?.qrForeground;
  const qrBackground = card?.qrBackground;

  useEffect(() => {
    if (!qrScanUrl || !qrForeground || !qrBackground) return;
    const key = `${qrScanUrl}|${qrForeground}|${qrBackground}`;
    if (key === serverQrKeyRef.current) return;

    let active = true;
    generateLiveQrAssets(qrScanUrl, qrForeground, qrBackground)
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
    setCard((prev) => {
      if (!prev) return prev;
      const nextDesign = patch.designConfig
        ? mergeNfcDesignConfig(prev.designConfig, patch.designConfig, prev)
        : prev.designConfig;
      const next = { ...prev, ...patch, designConfig: nextDesign };
      onCardLoadedRef.current?.(next);
      return next;
    });
  };

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!card) return false;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const { ok, data } = await saveNfcStudioCard(buildNfcCardSavePayload(card));
      if (!ok || !data.success || !data.card) {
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
