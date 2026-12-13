"use client";

import React, { useId } from "react";
import { Sparkles, X, Loader2 } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { useAiProductStudio } from "../../hooks/useAiProductStudio";
import { AiBlueprintPreviewCard } from "./AiBlueprintPreviewCard";

interface AiProductStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished: (product: { id: string; title: string; price: number; currency: string; fileUrl?: string }) => void;
}

export function AiProductStudioModal({ isOpen, onClose, onPublished }: AiProductStudioModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const {
    topic,
    setTopic,
    targetAudience,
    setTargetAudience,
    customPrice,
    setCustomPrice,
    blueprint,
    loading,
    publishing,
    error,
    handleGenerate,
    handlePublish,
  } = useAiProductStudio({ t, onPublished, onClose });

  useEscapeKey(isOpen && !loading && !publishing, onClose);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => e.target === e.currentTarget && !loading && !publishing && onClose()}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm ${getFontClass(locale)}`}
    >
      <div className="w-full max-w-2xl rounded-3xl bg-surface-container border border-outline-variant/30 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto relative text-start">
        <button
          type="button"
          onClick={onClose}
          disabled={loading || publishing}
          aria-label={t("common.close")}
          className="absolute top-4 end-4 p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 id={titleId} className="text-base font-black text-on-surface">{t("settings.aiStudioTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("settings.aiStudioSubtitle")}</p>
          </div>
        </div>

        {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

        <form onSubmit={handleGenerate} className="space-y-3 text-xs">
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t("settings.aiStudioTopicPlaceholder")}
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder={t("settings.aiStudioAudiencePlaceholder")}
              className="flex-1 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{t("settings.aiStudioGenerateBtn")}</span>
            </button>
          </div>
        </form>

        {blueprint && (
          <AiBlueprintPreviewCard
            blueprint={blueprint}
            customPrice={customPrice}
            onChangePrice={setCustomPrice}
            publishing={publishing}
            onPublish={handlePublish}
            t={t}
          />
        )}
      </div>
    </div>
  );
}
