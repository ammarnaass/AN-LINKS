"use client";

import React, { useState } from "react";
import { Loader2, Play } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface AiCopilotPlaygroundProps {
  onGenerated: () => void;
}

/** Interactive prompt tester for trying AI link title and bio generation. */
export function AiCopilotPlayground({ onGenerated }: AiCopilotPlaygroundProps) {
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
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isUrl
            ? { mode: "link_suggest", url: testInput.trim() }
            : { mode: "bio_suggest", niche: testInput.trim() }
        ),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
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
          text: data?.error || t("settings.aiPlaygroundUnavailable"),
        });
      }
    } catch {
      setTestFeedback({ type: "error", text: t("settings.aiPlaygroundNetErr") });
    } finally {
      setPlaygroundLoading(false);
    }
  };

  return (
    <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/30 space-y-2">
      <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
        <Play className="w-3.5 h-3.5 text-primary" /> {t("settings.aiPlaygroundTitle")}
      </span>
      <div className="flex gap-2">
        <input
          type="text"
          value={testInput}
          onChange={(e) => setTestInput(e.target.value)}
          placeholder={t("settings.aiPlaygroundPlaceholder")}
          className="flex-1 bg-surface-container-high px-3 py-1.5 rounded-lg border border-outline-variant/30 text-xs text-on-surface outline-none"
        />
        <button
          type="button"
          onClick={() => void handlePlaygroundTest()}
          disabled={playgroundLoading || !testInput.trim()}
          className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:opacity-90 disabled:opacity-50 flex items-center gap-1"
        >
          {playgroundLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : t("settings.aiPlaygroundRun")}
        </button>
      </div>
      {testFeedback && (
        <div
          className={`p-2.5 rounded-lg border text-xs font-medium ${
            testFeedback.type === "success"
              ? "bg-surface-container-high border-primary/20 text-primary"
              : "bg-error/10 border-error/30 text-error"
          }`}
        >
          {testFeedback.type === "success"
            ? t("settings.aiPlaygroundResult", { text: testFeedback.text })
            : testFeedback.text}
        </div>
      )}
    </div>
  );
}
