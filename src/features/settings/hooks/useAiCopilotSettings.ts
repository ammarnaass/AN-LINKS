"use client";

import { useEffect, useRef, useState } from "react";
import type { AiTone } from "../validators/ai-settings.validator";
import type { AiQuotaSummaryInfo } from "../components/ai/AiCopilotQuotaSummary";
import { fetchAiSettings, saveAiSettings } from "../services/settings-ai.client";

/** Manage AI Copilot preference fetching, quota tracking, and save persistence. */
export function useAiCopilotSettings(t: (key: string) => string) {
  const defaultNiche = t("settings.aiDefaultNiche");
  const defaultPlan = t("settings.aiDefaultPlan");

  const [tone, setTone] = useState<AiTone>("professional");
  const [niche, setNicheState] = useState(defaultNiche);
  const nicheLoadedRef = useRef(false);
  const [autoSuggestTitle, setAutoSuggestTitle] = useState(true);
  const [totalGenerations, setTotalGenerations] = useState(0);
  const [quotaInfo, setQuotaInfo] = useState<AiQuotaSummaryInfo>({
    model: "Gemini 2.5 Flash",
    allowed: false,
    planName: defaultPlan,
    dailyUsed: 0,
    dailyLimit: 0,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!nicheLoadedRef.current) setNicheState(defaultNiche);
  }, [defaultNiche]);

  useEffect(() => {
    fetchAiSettings()
      .then(({ ok, data: json }) => {
        if (!ok || !json.success) {
          setMessage({ type: "error", text: json.error || t("settings.aiLoadErr") });
          return;
        }
        if (json.data) {
          nicheLoadedRef.current = true;
          setTone((json.data.tone as AiTone) || "professional");
          setNicheState(json.data.niche || defaultNiche);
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

  const setNiche = (value: string) => {
    nicheLoadedRef.current = true;
    setNicheState(value);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const { ok, data: json } = await saveAiSettings({ tone, niche, autoSuggestTitle });
      if (ok && json.success) {
        setMessage({ type: "success", text: json.message || t("settings.aiSaveSuccess") });
      } else {
        setMessage({ type: "error", text: json.error || t("settings.aiSaveFailed") });
      }
    } catch {
      setMessage({ type: "error", text: t("settings.aiSaveNetworkErr") });
    } finally {
      setSaving(false);
    }
  };

  const recordGenerationIncrement = () => {
    setTotalGenerations((prev) => prev + 1);
    setQuotaInfo((prev) => ({ ...prev, dailyUsed: prev.dailyUsed + 1 }));
  };

  return {
    tone, setTone, niche, setNiche, autoSuggestTitle, setAutoSuggestTitle,
    totalGenerations, quotaInfo, saving, message, handleSave, recordGenerationIncrement,
  };
}

