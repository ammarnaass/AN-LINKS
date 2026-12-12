"use client";

import React, { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { suggestAiLinkTitle } from "../services/links.client";

interface AiLinkSuggestButtonProps {
  url: string;
  onSuggest: (suggestedTitle: string) => void;
}

export function AiLinkSuggestButton({ url, onSuggest }: AiLinkSuggestButtonProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleSuggest = async () => {
    if (!url || !url.trim()) return;
    setLoading(true);
    setErrorText(null);
    try {
      const { ok, data } = await suggestAiLinkTitle(url);
      const suggestedTitle = data.data?.title || data.title;
      if (ok && data.success && suggestedTitle) {
        onSuggest(suggestedTitle);
      } else {
        setErrorText(data.error || t("links.aiSuggestPaidOnly"));
      }
    } catch {
      setErrorText(t("links.aiSuggestNetworkError"));
    } finally {
      setLoading(false);
    }
  };

  if (!url || url.trim().length < 4) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleSuggest}
        disabled={loading}
        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:opacity-80 transition disabled:opacity-50 cursor-pointer"
        title={t("links.aiSuggestTitle")}
      >
        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
        <span>{loading ? t("links.aiSuggesting") : t("links.aiSuggestBtn")}</span>
      </button>
      {errorText && <span className="text-[10px] text-amber-400 font-medium">{errorText}</span>}
    </span>
  );
}
