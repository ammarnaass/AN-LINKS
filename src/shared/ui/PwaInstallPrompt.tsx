"use client";

import React, { useState, useEffect } from "react";
import { Smartphone, Download, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  COOKIE_CONSENT_UPDATED_EVENT,
  CookieConsentEventDetail,
  PWA_DISMISSED_STORAGE_KEY,
  hasCookieConsentDecision,
  shouldShowPwaPrompt,
} from "./banner-coordination";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface PwaInstallPromptProps {
  initialVisible?: boolean;
}

export function PwaInstallPrompt({ initialVisible = false }: PwaInstallPromptProps) {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isPromptReady, setIsPromptReady] = useState(initialVisible);
  const [isBannerVisible, setIsBannerVisible] = useState(false);
  const [hasConsentDecision, setHasConsentDecision] = useState(() =>
    initialVisible ? hasCookieConsentDecision() : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker if supported
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => {
          // Graceful silent fallback
        });
    }

    // Check if app is already running in standalone PWA mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) return;

    try {
      if (localStorage.getItem(PWA_DISMISSED_STORAGE_KEY)) return;
    } catch {
      // Storage unavailable
    }

    setHasConsentDecision(hasCookieConsentDecision());

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setHasConsentDecision(hasCookieConsentDecision());
      setIsPromptReady(true);
    };

    const handleCookieConsentChange = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentEventDetail>).detail;
      setIsBannerVisible(Boolean(detail?.isBannerVisible));
      setHasConsentDecision(hasCookieConsentDecision());
    };

    const handleStorageChange = () => {
      setHasConsentDecision(hasCookieConsentDecision());
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleCookieConsentChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleCookieConsentChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setIsPromptReady(false);
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setIsPromptReady(false);
    try {
      localStorage.setItem(PWA_DISMISSED_STORAGE_KEY, "true");
    } catch {
      // Storage unavailable fallback
    }
  };

  if (
    !shouldShowPwaPrompt({
      isPromptReady,
      isBannerVisible,
      hasConsentDecision,
    })
  ) {
    return null;
  }

  return (
    <div
      role="banner"
      aria-label={t("banners.pwaAriaLabel")}
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-6 sm:w-96 z-50 p-4 rounded-2xl bg-surface-container-high/95 backdrop-blur-md border border-outline-variant/40 shadow-2xl transition animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-primary/15 text-primary flex-shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-1 text-start">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-on-surface text-xs">{t("banners.pwaTitle")}</h4>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-on-surface-variant hover:text-on-surface p-1 rounded-md transition"
              aria-label={t("banners.pwaCloseLabel")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            {t("banners.pwaBody")}
          </p>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center gap-1.5 hover:opacity-90 shadow-sm transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t("banners.pwaInstall")}</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3 py-1.5 rounded-xl text-on-surface-variant hover:text-on-surface text-xs font-semibold transition"
            >
              {t("banners.pwaLater")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
