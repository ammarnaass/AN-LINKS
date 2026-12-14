"use client";

import React from "react";
import { ExternalLink, Smartphone, QrCode, RotateCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { PhoneFinish, PhonePreviewMode } from "@/shared/ui/phone/PhoneMockup";

interface MobilePreviewControlsProps {
  mode: PhonePreviewMode;
  onModeChange: (mode: PhonePreviewMode) => void;
  finish: PhoneFinish;
  onFinishChange: (finish: PhoneFinish) => void;
  publicUrl: string;
  onOpenQr: () => void;
  onRefresh: () => void;
}

export function MobilePreviewControls({
  mode,
  onModeChange,
  finish,
  onFinishChange,
  publicUrl,
  onOpenQr,
  onRefresh,
}: MobilePreviewControlsProps) {
  const { t } = useTranslation();

  const finishOptions: Array<{ id: PhoneFinish; label: string; color: string }> = [
    { id: "titanium", label: t("links.titanium"), color: "bg-[#455063]" },
    { id: "obsidian", label: t("links.obsidian"), color: "bg-[#1e232e]" },
    { id: "gold", label: t("links.gold"), color: "bg-[#6b5835]" },
  ];

  return (
    <div className="w-full max-w-[340px] mb-3 flex flex-col gap-2 px-1 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-bold text-on-surface">
          <Smartphone className="w-4 h-4 text-primary" />
          <span>{t("links.phonePreview")}</span>
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        </div>

        <div className="flex items-center gap-1.5">
          <div className="bg-surface-container-high/80 p-0.5 rounded-lg border border-outline-variant/30 flex items-center text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => onModeChange("simulator")}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                mode === "simulator"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
              title={t("links.modeInteractiveHint")}
            >
              {t("links.modeInteractive")}
            </button>
            <button
              type="button"
              onClick={() => onModeChange("webview")}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                mode === "webview"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
              title={t("links.modeWebviewHint")}
            >
              {t("links.modeWebview")}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenQr}
            className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
            title={t("links.scanQrHint")}
            aria-label={t("links.showQrLabel")}
          >
            <QrCode className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
            title={t("links.reloadPreview")}
            aria-label={t("links.reloadPreviewLabel")}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-on-surface-variant px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-outline">{t("links.chassisFinish")}</span>
          <div className="flex items-center gap-1.5">
            {finishOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onFinishChange(opt.id)}
                className={`w-3.5 h-3.5 rounded-full ${opt.color} transition-all cursor-pointer ${
                  finish === opt.id ? "ring-2 ring-primary scale-110" : "opacity-70 hover:opacity-100"
                }`}
                title={opt.label}
                aria-label={opt.label}
              />
            ))}
          </div>
        </div>

        <a
          href={publicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-[11px] text-primary hover:text-primary-fixed font-semibold transition"
        >
          <span>{t("links.visitLink")}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
