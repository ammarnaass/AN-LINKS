"use client";

import React from "react";
import { Activity, Share2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ProfileSettingsInput } from "../../validators/settings.validator";

interface MarketingPixelsCardProps {
  profile: ProfileSettingsInput;
  setProfile: React.Dispatch<React.SetStateAction<ProfileSettingsInput>>;
  onSave: () => void;
  isSaving: boolean;
  statusMessage?: { type: "success" | "error"; text: string } | null;
}

export function MarketingPixelsCard({
  profile,
  setProfile,
  onSave,
  isSaving,
  statusMessage,
}: MarketingPixelsCardProps) {
  const { t } = useTranslation();
  const ex = t("settings.pixelsExamplePrefix");

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-6 shadow-xl border border-outline-variant/30">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            <h3 className="text-base font-bold text-on-surface">{t("settings.pixelsTitle")}</h3>
          </div>
          <p className="text-xs text-on-surface-variant mt-1">{t("settings.pixelsSubtitle")}</p>
        </div>
        <span className="text-[10px] bg-primary/10 text-primary px-2.5 py-1 rounded-full font-bold">
          {t("settings.pixelsBadge")}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5 bg-surface-container/40 p-4 rounded-xl border border-outline-variant/20">
          <label className="text-xs font-bold text-on-surface flex items-center justify-between">
            <span>{t("settings.pixelsMetaLabel")}</span>
            <span className="text-[10px] text-on-surface-variant font-mono">fbq</span>
          </label>
          <input
            type="text"
            value={profile.metaPixelId || ""}
            onChange={(e) => setProfile({ ...profile, metaPixelId: e.target.value })}
            placeholder={`${ex} 123456789012345`}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
          />
          <p className="text-[11px] text-on-surface-variant">{t("settings.pixelsMetaHint")}</p>
        </div>

        <div className="space-y-1.5 bg-surface-container/40 p-4 rounded-xl border border-outline-variant/20">
          <label className="text-xs font-bold text-on-surface flex items-center justify-between">
            <span>TikTok Pixel</span>
            <span className="text-[10px] text-on-surface-variant font-mono">ttq</span>
          </label>
          <input
            type="text"
            value={profile.tiktokPixelId || ""}
            onChange={(e) => setProfile({ ...profile, tiktokPixelId: e.target.value })}
            placeholder={`${ex} C6ABCD123456789EFG`}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
          />
          <p className="text-[11px] text-on-surface-variant">{t("settings.pixelsTiktokHint")}</p>
        </div>

        <div className="space-y-1.5 bg-surface-container/40 p-4 rounded-xl border border-outline-variant/20">
          <label className="text-xs font-bold text-on-surface flex items-center justify-between">
            <span>Google Analytics 4 (GA4)</span>
            <span className="text-[10px] text-on-surface-variant font-mono">gtag</span>
          </label>
          <input
            type="text"
            value={profile.googleAnalyticsId || ""}
            onChange={(e) => setProfile({ ...profile, googleAnalyticsId: e.target.value })}
            placeholder={`${ex} G-XXXXXXXXXX`}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
          />
          <p className="text-[11px] text-on-surface-variant">{t("settings.pixelsGaHint")}</p>
        </div>

        <div className="space-y-1.5 bg-surface-container/40 p-4 rounded-xl border border-outline-variant/20">
          <label className="text-xs font-bold text-on-surface flex items-center justify-between">
            <span>Snapchat Pixel</span>
            <span className="text-[10px] text-on-surface-variant font-mono">snaptr</span>
          </label>
          <input
            type="text"
            value={profile.snapchatPixelId || ""}
            onChange={(e) => setProfile({ ...profile, snapchatPixelId: e.target.value })}
            placeholder={`${ex} xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
          />
          <p className="text-[11px] text-on-surface-variant">{t("settings.pixelsSnapHint")}</p>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            statusMessage.type === "success"
              ? "bg-primary/10 text-primary border border-primary/20"
              : "bg-error/10 text-error border border-error/20"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <p className="text-xs text-on-surface-variant flex items-center gap-1.5">
          <Share2 className="w-3.5 h-3.5 text-primary" />
          <span>{t("settings.pixelsFooterNote")}</span>
        </p>
        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:opacity-90 disabled:opacity-50 transition"
        >
          {isSaving ? t("common.saving") : t("settings.pixelsSaveBtn")}
        </button>
      </div>
    </div>
  );
}
