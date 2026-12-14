"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { suggestAiLinkTitle } from "../services/links.client";

/** Requests an AI-suggested link title for a given destination URL. */
export function useAiLinkSuggest(url: string, onSuggest: (suggestedTitle: string) => void) {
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

  return { loading, errorText, handleSuggest };
}
