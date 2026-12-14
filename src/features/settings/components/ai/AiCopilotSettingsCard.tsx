"use client";

import React from "react";
import { Sparkles, Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ALLOWED_AI_TONES, type AiTone } from "../../validators/ai-settings.validator";
import { AiCopilotPlayground } from "./AiCopilotPlayground";
import { AiCopilotQuotaSummary } from "./AiCopilotQuotaSummary";
import { useAiCopilotSettings } from "../../hooks/useAiCopilotSettings";

export function AiCopilotSettingsCard() {
  const { t } = useTranslation();
  const {
    tone, setTone, niche, setNiche, autoSuggestTitle, setAutoSuggestTitle,
    totalGenerations, quotaInfo, saving, message, handleSave, recordGenerationIncrement,
  } = useAiCopilotSettings(t);

  const toneLabels: Record<AiTone, string> = {
    professional: t("settings.aiToneProfessional"),
    creative: t("settings.aiToneCreative"),
    direct: t("settings.aiToneDirect"),
    technical: t("settings.aiToneTechnical"),
  };

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-6 shadow-xl border border-outline-variant/30">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("settings.aiTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("settings.aiSubtitle", { model: quotaInfo.model })}</p>
          </div>
        </div>
      </div>

      <AiCopilotQuotaSummary totalGenerations={totalGenerations} quotaInfo={quotaInfo} />

      {message && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${message.type === "success" ? "bg-primary/10 text-primary border border-primary/20" : "bg-error/10 text-error border border-error/20"}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-medium text-on-surface-variant">{t("settings.aiToneLabel")}</label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {ALLOWED_AI_TONES.map((toneKey) => (
              <button
                key={toneKey}
                type="button"
                onClick={() => setTone(toneKey)}
                className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-between ${
                  tone === toneKey
                    ? "bg-primary text-on-primary border-primary shadow-sm"
                    : "bg-surface-container text-on-surface border-outline-variant/30 hover:bg-surface-container-high"
                }`}
              >
                <span>{toneLabels[toneKey]}</span>
                {tone === toneKey && <Check className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-on-surface-variant">{t("settings.aiNicheLabel")}</label>
          <input
            type="text"
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            required
          />
        </div>

        <label className="flex items-center gap-2 p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={autoSuggestTitle}
            onChange={(e) => setAutoSuggestTitle(e.target.checked)}
            className="rounded text-primary focus:ring-primary/40"
          />
          <span className="text-on-surface font-medium">{t("settings.aiAutoSuggestLabel")}</span>
        </label>

        <AiCopilotPlayground onGenerated={recordGenerationIncrement} />

        <div className="pt-2 border-t border-outline-variant/20 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-primary text-on-primary font-bold text-xs shadow hover:opacity-90 disabled:opacity-50 transition"
          >
            {saving ? t("common.saving") : t("settings.aiSaveBtn")}
          </button>
        </div>
      </form>
    </div>
  );
}
