"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import type { LinkData } from "../types/links.types";
import { LinkAppearanceCustomizer } from "./LinkAppearanceCustomizer";
import { LinkScheduleAndLockPanel } from "./LinkScheduleAndLockPanel";
import { LinkAbTestingPanel } from "./LinkAbTestingPanel";
import { LinkInlineEdit } from "./LinkInlineEdit";
import { LinkCardActions } from "./LinkCardActions";
import { LinkCardBadges } from "./LinkCardBadges";
import { LinkCardMoveRail } from "./LinkCardMoveRail";
import { useLinkCardEditor } from "../hooks/useLinkCardEditor";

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
  const {
    isEditing, setIsEditing, isCustomizing, setIsCustomizing, isDragOver,
    editTitle, setEditTitle, editUrl, setEditUrl, error,
    platformSlug, platformName, platformColor, PlatformIcon, hasCustomStyles,
    handleSave, handleCancelEdit, dragProps,
  } = useLinkCardEditor({ link, locale, t, onUpdate, draggedId, onDragStartId, onDragReorder });

  if (isEditing) {
    return (
      <LinkInlineEdit
        linkType={link.type}
        editTitle={editTitle}
        setEditTitle={setEditTitle}
        editUrl={editUrl}
        setEditUrl={setEditUrl}
        error={error}
        onCancel={handleCancelEdit}
        onSave={handleSave}
      />
    );
  }

  const formattedClicks = (link.clicksCount ?? link.clicks ?? 0).toLocaleString(toIntlLocale(locale));

  return (
    <div
      {...dragProps}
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
          <LinkCardMoveRail index={index} totalCount={totalCount} onMove={onMove} />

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
                  {platformColor && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: platformColor }} />}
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
