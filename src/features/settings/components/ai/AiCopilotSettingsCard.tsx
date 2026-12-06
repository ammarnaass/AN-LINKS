"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Bot, Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ALLOWED_AI_TONES, AiTone } from "../../validators/ai-settings.validator";
import { AiCopilotPlayground } from "./AiCopilotPlayground";

export function AiCopilotSettingsCard() {
  const { t } = useTranslation();
  const defaultNiche = t("settings.aiDefaultNiche");
  const defaultPlan = t("settings.aiDefaultPlan");

  const TONE_LABELS: Record<AiTone, string> = {
    professional: t("settings.aiToneProfessional"),
    creative: t("settings.aiToneCreative"),
    direct: t("settings.aiToneDirect"),
    technical: t("settings.aiToneTechnical"),
  };

  const [tone, setTone] = useState<AiTone>("professional");
  const [niche, setNiche] = useState(defaultNiche);
  const nicheLoadedRef = useRef(false);
  const [autoSuggestTitle, setAutoSuggestTitle] = useState(true);
  const [totalGenerations, setTotalGenerations] = useState(0);
  const [quotaInfo, setQuotaInfo] = useState<{
    model: string;
    allowed: boolean;
    planName: string;
    dailyUsed: number;
    dailyLimit: number;
  }>({
    model: "Gemini 2.5 Flash",
    allowed: false,
    planName: defaultPlan,
    dailyUsed: 0,
    dailyLimit: 0,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!nicheLoadedRef.current) setNiche(defaultNiche);
  }, [defaultNiche]);

  useEffect(() => {
    fetch("/api/settings/ai")
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok || !json?.success) {
          setMessage({ type: "error", text: json?.error || t("settings.aiLoadErr") });
          return;
        }
        if (json.data) {
          nicheLoadedRef.current = true;
          setTone(json.data.tone || "professional");
          setNiche(json.data.niche || defaultNiche);
          setAutoSuggestTitle(json.data.autoSuggestTitle !== false);
          setTotalGenerations(json.data.totalGenerations ?? 0);
        }
        if (json.quota) {
          setQuotaInfo({
            model: json.quota.model || "Gemini 2.5 Flash",
            allowed: Boolean(json.quota.allowed),
            planName: json.quota.planName || defaultPlan,
            dailyUsed: Number(json.quota.dailyUsed ?? 0),
            dailyLimit: Number(json.quota.dailyLimit ?? 0),
          });
        }
      })
      .catch(() => {
        setMessage({ type: "error", text: t("settings.aiLoadNetworkErr") });
      });
  }, [t, defaultNiche, defaultPlan]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tone, niche, autoSuggestTitle }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setMessage({ type: "success", text: json.message || t("settings.aiSaveSuccess") });
      } else {
        setMessage({ type: "error", text: json?.error || t("settings.aiSaveFailed") });
      }
    } catch {
      setMessage({ type: "error", text: t("settings.aiSaveNetworkErr") });
    } finally {
      setSaving(false);
    }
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
            <p className="text-xs text-on-surface-variant">
              {t("settings.aiSubtitle", { model: quotaInfo.model })}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
        <div className="space-y-1">
          <span className="text-[11px] text-on-surface-variant flex items-center gap-1 font-medium">
            <Bot className="w-3.5 h-3.5 text-primary" />
            <span>{t("settings.aiTotalGens")}</span>
          </span>
          <p className="text-base font-bold text-on-surface font-mono">
            {t("settings.aiRequestsCount", { count: totalGenerations })}
          </p>
        </div>
        <div className="space-y-1">
          <span className="text-[11px] text-on-surface-variant font-medium">{t("settings.aiModelLabel")}</span>
          <p className="text-sm font-bold text-primary font-mono">{quotaInfo.model}</p>
        </div>
        <div className="space-y-1">
          <span className="text-[11px] text-on-surface-variant font-medium">{t("settings.aiQuotaStatus")}</span>
          <p className={`text-sm font-bold ${quotaInfo.allowed ? "text-emerald-400" : "text-amber-400"}`}>
            {quotaInfo.allowed
              ? t("settings.aiQuotaEnabled", {
                  used: quotaInfo.dailyUsed,
                  limit: quotaInfo.dailyLimit || "∞",
                  plan: quotaInfo.planName,
                })
              : t("settings.aiQuotaUpgrade", {
                  used: quotaInfo.dailyUsed,
                  limit: quotaInfo.dailyLimit,
                })}
          </p>
        </div>
      </div>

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
                <span>{TONE_LABELS[toneKey]}</span>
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
            onChange={(e) => {
              nicheLoadedRef.current = true;
              setNiche(e.target.value);
            }}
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

        <AiCopilotPlayground
          onGenerated={() => {
            setTotalGenerations((prev) => prev + 1);
            setQuotaInfo((prev) => ({ ...prev, dailyUsed: prev.dailyUsed + 1 }));
          }}
        />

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
