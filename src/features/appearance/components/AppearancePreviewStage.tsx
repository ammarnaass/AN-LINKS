"use client";

import React, { useState } from "react";
import { ExternalLink, Globe, Monitor, Smartphone } from "lucide-react";
import { PhoneMockup, PhoneWebviewIframe } from "@/shared/ui/phone/PhoneMockup";
import { useTranslation } from "@/shared/i18n";
import { PreviewState, toPhoneMockupProps } from "@/shared/preview";
import type { StudioSectionKey } from "./ThemeCustomizer";

type PreviewStageMode = "simulator" | "webview" | "desktop";

interface AppearancePreviewStageProps {
  preview: PreviewState;
  onFocusSection?: (section: StudioSectionKey) => void;
}

export function AppearancePreviewStage({ preview, onFocusSection }: AppearancePreviewStageProps) {
  const { t } = useTranslation();
  const [stageMode, setStageMode] = useState<PreviewStageMode>("simulator");

  const modeTabs: Array<{ key: PreviewStageMode; label: string; icon: React.ReactNode }> = [
    { key: "simulator", label: t("appearance.previewModes.simulator"), icon: <Smartphone className="w-3.5 h-3.5" /> },
    { key: "webview", label: t("appearance.previewModes.webview"), icon: <Globe className="w-3.5 h-3.5" /> },
    { key: "desktop", label: t("appearance.previewModes.desktop"), icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full max-w-[420px] mb-2.5 flex items-center justify-between px-1 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-on-surface-variant">
          <Smartphone className="w-4 h-4 text-primary" />
          <span>{t("appearance.livePreview")}</span>
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        </div>
        <a
          href={`/${preview.username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-primary hover:underline font-semibold transition"
        >
          <span>{t("appearance.visitPage")}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="w-full max-w-[420px] mb-4 grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/25">
        {modeTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStageMode(tab.key)}
            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
              stageMode === tab.key
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {tab.icon}
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </div>

      {stageMode === "desktop" ? (
        <div className="w-full max-w-[460px] rounded-2xl border border-outline-variant/40 bg-surface-container-lowest overflow-hidden shadow-2xl">
          <div className="px-3 py-2 bg-surface-container-high border-b border-outline-variant/25 flex items-center justify-between text-[10px] text-on-surface-variant font-mono" dir="ltr">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400/70" />
              <span className="w-2 h-2 rounded-full bg-amber-400/70" />
              <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
            </span>
            <span>/{preview.username} · 1024px</span>
            <span />
          </div>
          <div dir="ltr" className="relative w-full h-[540px] overflow-hidden bg-surface-container-lowest flex justify-center">
            <div className="w-[450px] h-full overflow-hidden">
              <div className="w-[1024px] h-[1200px] origin-top-left" style={{ transform: "scale(0.439)" }}>
                <PhoneWebviewIframe username={preview.username} livePayload={preview} className="w-full h-full" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <PhoneMockup
          showFloatingCards={false}
          mode={stageMode === "webview" ? "webview" : "simulator"}
          livePayload={stageMode === "webview" ? preview : undefined}
          onFocusSection={onFocusSection}
          {...toPhoneMockupProps(preview)}
        />
      )}
    </div>
  );
}
