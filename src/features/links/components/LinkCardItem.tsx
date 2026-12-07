"use client";

import React, { useState } from "react";
import { ArrowUp, ArrowDown, ExternalLink, GripVertical } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";
import { validateLinkInput } from "../validators/link.validator";
import { detectPlatform, DEFAULT_PLATFORM_PATTERNS } from "../services/platform-detector";
import { getSocialIcon } from "@/shared/ui";
import { LinkAppearanceCustomizer } from "./LinkAppearanceCustomizer";
import { LinkScheduleAndLockPanel } from "./LinkScheduleAndLockPanel";
import { LinkAbTestingPanel } from "./LinkAbTestingPanel";
import { LinkInlineEdit } from "./LinkInlineEdit";
import { LinkCardActions } from "./LinkCardActions";
import { LinkCardBadges } from "./LinkCardBadges";

interface LinkCardItemProps {
  link: LinkData;
  index: number;
  totalCount: number;
  onUpdate: (updated: LinkData) => void;
  onDelete: (id: string) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  draggedId?: string | null;
  onDragStartId?: (id: string | null) => void;
  onDragReorder?: (sourceId: string, targetId: string) => void;
}

export function LinkCardItem({
  link,
  index,
  totalCount,
  onUpdate,
  onDelete,
  onMove,
  draggedId,
  onDragStartId,
  onDragReorder,
}: LinkCardItemProps) {
  const { t, locale } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editTitle, setEditTitle] = useState(link.title);
  const [editUrl, setEditUrl] = useState(link.url);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isEditing) {
      setEditTitle(link.title);
      setEditUrl(link.url);
    }
  }, [link.title, link.url, isEditing]);

  const platformSlug = link.platform?.slug || link.platformId || detectPlatform(link.url)?.slug;
  const matched = platformSlug ? DEFAULT_PLATFORM_PATTERNS.find((p) => p.slug === platformSlug) : null;
  const platformName =
    locale === "ar"
      ? link.platform?.nameAr || matched?.nameAr || platformSlug
      : link.platform?.nameEn || matched?.nameEn || platformSlug;
  const platformColor = link.platform?.brandColor || matched?.brandColor;
  const PlatformIcon = platformSlug ? getSocialIcon(platformSlug) : null;

  const hasCustomStyles = Boolean(
    link.thumbnailUrl || link.customBgColor || link.customTextColor || link.customBorderColor || link.customShadow || (link.bentoSpan && link.bentoSpan !== "1x1")
  );

  const handleSave = () => {
    const isHeader = link.type === "HEADER";
    const targetUrl = isHeader ? (editUrl.trim() || "https://header.anlinks.dev") : editUrl;
    const validation = validateLinkInput({ title: editTitle, url: targetUrl, type: link.type }, locale);
    if (!validation.valid || !validation.normalizedUrl) {
      setError(validation.error || t("links.editError"));
      return;
    }

    const detected = isHeader ? null : detectPlatform(validation.normalizedUrl);
    onUpdate({
      ...link,
      title: validation.title!,
      url: validation.normalizedUrl,
      platformId: detected?.slug || link.platformId,
    });
    setIsEditing(false);
    setError(null);
  };

  if (isEditing) {
    return (
      <LinkInlineEdit
        linkType={link.type}
        editTitle={editTitle}
        setEditTitle={setEditTitle}
        editUrl={editUrl}
        setEditUrl={setEditUrl}
        error={error}
        onCancel={() => {
          setEditTitle(link.title);
          setEditUrl(link.url);
          setError(null);
          setIsEditing(false);
        }}
        onSave={handleSave}
      />
    );
  }

  const formattedClicks = (link.clicksCount ?? link.clicks ?? 0).toLocaleString(toIntlLocale(locale));

  return (
    <div
      draggable={Boolean(onDragReorder)}
      onDragStart={(e) => {
        if (!onDragReorder) return;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", link.id);
        onDragStartId?.(link.id);
      }}
      onDragOver={(e) => {
        if (!onDragReorder || !draggedId || draggedId === link.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => {
        if (isDragOver) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const sourceId = e.dataTransfer.getData("text/plain") || draggedId;
        if (sourceId && sourceId !== link.id) {
          onDragReorder?.(sourceId, link.id);
        }
        onDragStartId?.(null);
      }}
      onDragEnd={() => {
        setIsDragOver(false);
        onDragStartId?.(null);
      }}
      className={`group relative overflow-hidden rounded-xl p-4 transition-all border ${
        isDragOver
          ? "ring-2 ring-primary/60 border-primary bg-surface-container-high"
          : link.isActive
            ? "bg-surface-container hover:bg-surface-container-high border-outline-variant/30 hover:border-outline-variant/50 shadow-md"
            : "bg-surface-container-lowest/60 border-outline-variant/20 opacity-60 hover:opacity-85"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="flex flex-col items-center gap-0.5 mt-0.5 text-on-surface-variant">
            <button
              type="button"
              onClick={() => onMove(index, "up")}
              disabled={index === 0}
              title={t("links.moveUp")}
              aria-label={t("links.moveUp")}
              className="p-1 rounded hover:bg-surface-container-highest hover:text-on-surface disabled:opacity-20 transition"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <GripVertical className="w-4 h-4 text-outline cursor-grab" />
            <button
              type="button"
              onClick={() => onMove(index, "down")}
              disabled={index === totalCount - 1}
              title={t("links.moveDown")}
              aria-label={t("links.moveDown")}
              className="p-1 rounded hover:bg-surface-container-highest hover:text-on-surface disabled:opacity-20 transition"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <LinkCardBadges link={link} hasCustomStyles={hasCustomStyles} />

            <div className="flex items-center gap-2 mt-1.5">
              {link.thumbnailUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={link.thumbnailUrl} alt="" className="w-5 h-5 rounded object-cover shrink-0 border border-white/20" />
              )}
              <h4 className="font-bold text-on-surface text-base truncate">{link.title}</h4>
            </div>

            {link.type !== "HEADER" && (
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="text-start text-xs text-on-surface-variant hover:text-primary truncate max-w-sm mt-0.5 flex items-center gap-1"
              >
                <span>{link.url.replace(/^https?:\/\//i, "")}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            <div className="flex flex-wrap items-center gap-2.5 mt-2 pt-1">
              <span className="inline-flex items-center gap-1 text-primary text-xs bg-primary/10 px-2 py-0.5 rounded font-mono">
                <span className="material-symbols-outlined text-[13px]">ads_click</span>
                <span>{t("links.clicks", { count: formattedClicks })}</span>
              </span>
              {platformSlug && platformSlug !== "custom" && PlatformIcon && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-[11px] font-medium text-on-surface">
                  {platformColor && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: platformColor }}
                    />
                  )}
                  <PlatformIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{platformName}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <LinkCardActions
          link={link}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onStartEdit={() => setIsEditing(true)}
          isCustomizing={isCustomizing}
          setIsCustomizing={setIsCustomizing}
          hasCustomStyles={hasCustomStyles}
        />
      </div>

      {isCustomizing && (
        <>
          <LinkAppearanceCustomizer link={link} onUpdate={onUpdate} />
          <LinkScheduleAndLockPanel link={link} onUpdate={onUpdate} />
          <LinkAbTestingPanel link={link} onUpdate={onUpdate} />
        </>
      )}
    </div>
  );
}
