"use client";

import { useEffect, useState } from "react";
import type { LinkData } from "../types/links.types";
import { validateLinkInput } from "../validators/link.validator";
import { detectPlatform, DEFAULT_PLATFORM_PATTERNS } from "../utils/platform-detector.utils";
import { getSocialIcon } from "@/shared/ui";
import type { Locale } from "@/shared/i18n";

/** Manage inline edit state, platform branding metadata, and drag-and-drop handlers for LinkCardItem. */
export function useLinkCardEditor(params: {
  link: LinkData;
  locale: Locale;
  t: (key: string) => string;
  onUpdate: (updated: LinkData) => void;
  draggedId?: string | null;
  onDragStartId?: (id: string | null) => void;
  onDragReorder?: (sourceId: string, targetId: string) => void;
}) {
  const { link, locale, t, onUpdate, draggedId, onDragStartId, onDragReorder } = params;
  const [isEditing, setIsEditing] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editTitle, setEditTitle] = useState(link.title);
  const [editUrl, setEditUrl] = useState(link.url);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
    onUpdate({ ...link, title: validation.title!, url: validation.normalizedUrl, platformId: detected?.slug || link.platformId });
    setIsEditing(false);
    setError(null);
  };

  const handleCancelEdit = () => {
    setEditTitle(link.title);
    setEditUrl(link.url);
    setError(null);
    setIsEditing(false);
  };

  const dragProps = {
    draggable: Boolean(onDragReorder),
    onDragStart: (e: React.DragEvent) => {
      if (!onDragReorder) return;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", link.id);
      onDragStartId?.(link.id);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!onDragReorder || !draggedId || draggedId === link.id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (!isDragOver) setIsDragOver(true);
    },
    onDragLeave: () => { if (isDragOver) setIsDragOver(false); },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const sourceId = e.dataTransfer.getData("text/plain") || draggedId;
      if (sourceId && sourceId !== link.id) onDragReorder?.(sourceId, link.id);
      onDragStartId?.(null);
    },
    onDragEnd: () => { setIsDragOver(false); onDragStartId?.(null); },
  };

  return {
    isEditing, setIsEditing, isCustomizing, setIsCustomizing, isDragOver,
    editTitle, setEditTitle, editUrl, setEditUrl, error,
    platformSlug, platformName, platformColor, PlatformIcon, hasCustomStyles,
    handleSave, handleCancelEdit, dragProps,
  };
}
