"use client";

import React, { useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { validateLinkInput } from "../validators/link.validator";
import type { LinkData, LinkType } from "../types/links.types";
import { detectPlatform } from "../utils/platform-detector.utils";
import { detectAutoLinkType } from "../utils/media-embed";
import { getSocialIcon } from "@/shared/ui";
import { LinkTypeSelectorTabs } from "./LinkTypeSelectorTabs";
import { LinkUrlTitleFields } from "./LinkUrlTitleFields";

interface AddLinkFormProps {
  onAdd: (newLink: LinkData) => Promise<void> | void;
  onCancel: () => void;
  existingCount: number;
}

export function AddLinkForm({ onAdd, onCancel, existingCount }: AddLinkFormProps) {
  const { t, locale } = useTranslation();
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [linkType, setLinkType] = useState<LinkType>("LINK");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const detectedPlatform = detectPlatform(newUrl);

  const handleUrlChange = (val: string) => {
    setNewUrl(val);
    if (linkType !== "HEADER") setLinkType(detectAutoLinkType(val));
    const detected = detectPlatform(val);
    if (detected && !newTitle.trim()) {
      setNewTitle(locale === "ar" ? detected.nameAr : detected.nameEn);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetUrl = linkType === "HEADER" ? (newUrl.trim() || "https://header.anlinks.dev") : newUrl;
    const validation = validateLinkInput({ title: newTitle, url: targetUrl, type: linkType }, locale);
    if (!validation.valid || !validation.normalizedUrl) {
      setError(validation.error || t("links.invalidInput"));
      return;
    }

    const detected = detectPlatform(validation.normalizedUrl);
    const newLink: LinkData = {
      id: `link-${Date.now()}`,
      title: validation.title!,
      url: validation.normalizedUrl,
      type: linkType,
      isActive: true,
      position: existingCount,
      platformId: detected?.slug || null,
      clicks: 0,
      clicksCount: 0,
    };

    try {
      setIsSubmitting(true);
      await onAdd(newLink);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("links.addFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const PlatformIcon = detectedPlatform ? getSocialIcon(detectedPlatform.slug) : null;
  const detectedName = detectedPlatform
    ? locale === "ar" ? detectedPlatform.nameAr : detectedPlatform.nameEn
    : "";

  return (
    <form onSubmit={handleSubmit} className="rounded-xl bg-surface-container p-5 border border-primary/40 shadow-xl space-y-4 animate-in fade-in slide-in-from-top-2">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-on-surface text-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[20px]">add_link</span>
          <span>{t("links.addNew")}</span>
        </h4>
        <button type="button" onClick={onCancel} className="text-xs text-on-surface-variant hover:text-on-surface">
          {t("common.cancel")}
        </button>
      </div>

      <LinkTypeSelectorTabs linkType={linkType} onSelect={setLinkType} />

      {error && (
        <div className="p-3 rounded-lg bg-error-container/20 border border-error/40 text-error text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <LinkUrlTitleFields
        linkType={linkType}
        newTitle={newTitle}
        newUrl={newUrl}
        onTitleChange={setNewTitle}
        onUrlChange={handleUrlChange}
      />

      {detectedPlatform && linkType === "LINK" && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: detectedPlatform.brandColor }} />
          {PlatformIcon && <PlatformIcon className="w-4 h-4 shrink-0 text-on-surface" />}
          <span className="font-semibold text-primary">{t("links.platformDetected", { name: detectedName })}</span>
          <span className="text-[11px] text-on-surface-variant font-mono">({detectedPlatform.slug})</span>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-md hover:opacity-90 transition-all disabled:opacity-50">
          {isSubmitting ? t("common.saving") : t("links.saveAndPublish")}
        </button>
      </div>
    </form>
  );
}
