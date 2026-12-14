"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { runAiCopilotPrompt } from "../services/settings-ai.client";

/** Runs AI Copilot link/bio suggestion tests in the playground widget. */
export function useAiCopilotPlayground(onGenerated: () => void) {
  const { t } = useTranslation();
  const [testInput, setTestInput] = useState("");
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handlePlaygroundTest = async () => {
    if (!testInput.trim()) return;
    setPlaygroundLoading(true);
    setTestFeedback(null);
    try {
      const isUrl = testInput.startsWith("http://") || testInput.startsWith("https://");
      const { ok, data } = await runAiCopilotPrompt(
        isUrl
          ? { mode: "link_suggest", url: testInput.trim() }
          : { mode: "bio_suggest", niche: testInput.trim() }
      );
      if (ok && data.success) {
        setTestFeedback({
          type: "success",
          text:
            data.data?.title ||
            data.data?.bio ||
            data.title ||
            data.suggestions?.[0] ||
            t("settings.aiPlaygroundSuccess"),
        });
        onGenerated();
      } else {
        setTestFeedback({
          type: "error",
          text: data.error || t("settings.aiPlaygroundUnavailable"),
        });
      }
    } catch {
      setTestFeedback({ type: "error", text: t("settings.aiPlaygroundNetErr") });
    } finally {
      setPlaygroundLoading(false);
    }
  };

  return { testInput, setTestInput, playgroundLoading, testFeedback, handlePlaygroundTest };
}
