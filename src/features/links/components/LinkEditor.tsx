"use client";

import React, { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";
import { LinkHealthBanner } from "./LinkHealthBanner";
import { AddLinkForm } from "./AddLinkForm";
import { LinkCardItem } from "./LinkCardItem";
import { reorderLinkById, moveLinkById } from "../validators/link.validator";

interface LinkEditorProps {
  links: LinkData[];
  onLinksChange: (newLinks: LinkData[]) => void;
  onAddLink?: (input: { title: string; url: string; type?: string; platformId?: string | null }) => Promise<LinkData | void>;
  onUpdateLink?: (id: string, updated: Partial<LinkData>) => Promise<void>;
  onDeleteLink?: (id: string) => Promise<void>;
  filter?: "all" | "active" | "draft";
}

export function LinkEditor({
  links,
  onLinksChange,
  onAddLink,
  onUpdateLink,
  onDeleteLink,
  filter = "all",
}: LinkEditorProps) {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const filteredLinks = links.filter((link) => {
    if (filter === "active") return link.isActive;
    if (filter === "draft") return !link.isActive;
    return true;
  });

  const handleAdd = async (newLink: LinkData) => {
    if (onAddLink) {
      await onAddLink({
        title: newLink.title,
        url: newLink.url,
        type: newLink.type,
        platformId: newLink.platformId,
      });
    } else {
      onLinksChange([...links, newLink]);
    }
    setIsAdding(false);
  };

  const handleUpdate = async (updated: LinkData) => {
    if (onUpdateLink) {
      await onUpdateLink(updated.id, updated);
    } else {
      onLinksChange(links.map((l) => (l.id === updated.id ? updated : l)));
    }
  };

  const handleDelete = async (id: string) => {
    if (onDeleteLink) {
      await onDeleteLink(id);
    } else {
      onLinksChange(
        links
          .filter((l) => l.id !== id)
          .map((l, idx) => ({ ...l, position: idx }))
      );
    }
  };

  const handleMove = (visibleIndex: number, direction: "up" | "down") => {
    const visibleIds = filteredLinks.map((l) => l.id);
    const target = filteredLinks[visibleIndex];
    if (!target) return;
    const reordered = reorderLinkById(links, target.id, direction, visibleIds);
    onLinksChange(reordered);
  };

  const handleDragReorder = (sourceId: string, targetId: string) => {
    const reordered = moveLinkById(links, sourceId, targetId);
    if (reordered !== links) {
      onLinksChange(reordered);
    }
  };

  return (
    <div className="space-y-4">
      <LinkHealthBanner
        isAdding={isAdding}
        onToggleAdd={() => setIsAdding(!isAdding)}
        links={links}
      />

      {isAdding && (
        <AddLinkForm
          existingCount={links.length}
          onAdd={handleAdd}
          onCancel={() => setIsAdding(false)}
        />
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">reorder</span>
            <h3 className="font-bold text-on-surface text-sm">
              {t("links.listTitle", { count: filteredLinks.length })}
            </h3>
          </div>
          <span className="text-xs text-on-surface-variant">{t("links.reorderHint")}</span>
        </div>

        {filteredLinks.length === 0 ? (
          <div className="text-center py-12 rounded-xl bg-surface-container-low border border-outline-variant/20">
            <p className="text-sm text-on-surface-variant">{t("links.emptySection")}</p>
          </div>
        ) : (
          filteredLinks.map((link, idx) => (
            <LinkCardItem
              key={link.id}
              link={link}
              index={idx}
              totalCount={filteredLinks.length}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              onMove={handleMove}
              draggedId={draggedId}
              onDragStartId={setDraggedId}
              onDragReorder={handleDragReorder}
            />
          ))
        )}
      </div>
    </div>
  );
}
