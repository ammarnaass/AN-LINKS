"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShieldCheck, Cookie, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  CONSENT_STORAGE_KEY,
  dispatchCookieConsentUpdate,
  hasCookieConsentDecision,
} from "./banner-coordination";

export interface CookieConsentBannerProps {
  initialVisible?: boolean;
}

export function CookieConsentBanner({
  initialVisible = false,
}: CookieConsentBannerProps) {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(initialVisible);

  useEffect(() => {
    if (!hasCookieConsentDecision()) {
      // Small delay so it animates in smoothly after initial render
      const timer = setTimeout(() => {
        setIsVisible(true);
        dispatchCookieConsentUpdate({ isBannerVisible: true });
      }, 800);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleConsent = (level: "all" | "essential") => {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, level);
    } catch {
      // Storage unavailable
    }
    setIsVisible(false);
    dispatchCookieConsentUpdate({ level, isBannerVisible: false });
  };

  if (!isVisible) return null;

  return (
    <div
      role="region"
      aria-label={t("banners.cookieAriaLabel")}
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-6 sm:max-w-[420px] z-50 p-4 rounded-2xl bg-surface-container-high/95 backdrop-blur-xl border border-outline-variant/35 shadow-2xl animate-fadeIn transition-all"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5 border border-primary/20">
          <Cookie className="w-4 h-4" />
        </div>
        <div className="flex-1 text-start">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
              <span>{t("banners.cookieTitle")}</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            </h4>
            <button
              onClick={() => handleConsent("essential")}
              aria-label={t("banners.cookieCloseLabel")}
              className="text-outline hover:text-on-surface p-1 rounded-lg transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-on-surface-variant mt-1.5 leading-relaxed">
            {t("banners.cookieBody")}{" "}
            <Link href="/privacy" className="text-primary underline hover:text-primary/80 transition">
              {t("banners.cookiePrivacyLink")}
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 mt-3.5 pt-3 border-t border-outline-variant/25">
        <button
          onClick={() => handleConsent("essential")}
          className="px-3 py-1.5 rounded-xl text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest/50 transition"
        >
          {t("banners.cookieEssential")}
        </button>
        <button
          onClick={() => handleConsent("all")}
          className="px-4 py-1.5 rounded-xl text-[11px] font-bold bg-primary text-on-primary shadow-sm hover:brightness-110 active:scale-95 transition"
        >
          {t("banners.cookieAcceptAll")}
        </button>
      </div>
    </div>
  );
}
