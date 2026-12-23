"use client";

import React from "react";
import { Bot } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import type { BioCopilotPosition } from "@/shared/types/appearance-config.types";

interface PhoneAiCopilotPreviewProps {
  visible: boolean;
  position: BioCopilotPosition;
  accentColor?: string | null;
  onFocus?: () => void;
}

export function PhoneAiCopilotPreview({
  visible,
  position,
  accentColor,
  onFocus,
}: PhoneAiCopilotPreviewProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  const accent = accentColor || "#4edea3";
  const textCls = getAccentContrastTextClass(accent);
  const posClass = position === "bottom-start" ? "start-3" : "end-3";

  return (
    <button
      type="button"
      onClick={onFocus}
      title={t("bio.aiAskCta")}
      className={`absolute bottom-11 ${posClass} z-20 px-2.5 py-1.5 rounded-full shadow-lg border border-white/20 flex items-center gap-1 text-[10px] font-bold cursor-pointer ${textCls}`}
      style={{ backgroundColor: accent }}
    >
      <Bot className="w-3.5 h-3.5" />
      <span>{t("bio.aiAskCta")}</span>
    </button>
  );
}
