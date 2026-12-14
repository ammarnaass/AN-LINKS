"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { runAiCopilotPrompt } from "../services/settings-ai.client";

/** Generates AI bio copy variants and manages suggestion popover state. */
export function useAiBioSuggest(
  displayName: string | undefined,
  currentBio: string | undefined,
  onSuggest: (suggestedBio: string) => void
) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setVariants([]);
    try {
      const { data } = await runAiCopilotPrompt({
        mode: "bio_suggest",
        niche: displayName || t("settings.aiDefaultNiche"),
        currentBio,
      });
      if (data.success) {
        const options = data.data?.options || data.suggestions;
        const primaryBio = data.data?.bio || (Array.isArray(options) ? options[0] : undefined);
        if (primaryBio) onSuggest(primaryBio);
        if (Array.isArray(options) && options.length > 0) {
          setVariants(options);
          setIsOpen(true);
        }
      }
    } catch {
      // Graceful error fallback
    } finally {
      setLoading(false);
    }
  };

  const handlePickVariant = (text: string) => {
    onSuggest(text);
    setIsOpen(false);
  };

  return { loading, variants, isOpen, setIsOpen, handleGenerate, handlePickVariant };
}
