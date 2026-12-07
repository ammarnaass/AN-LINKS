"use client";

import { useState, useRef } from "react";
import type { LinkData, SocialItem } from "@/features/links";
import { usePreview } from "@/features/dashboard";
import {
  createLinkClient,
  updateLinkClient,
  deleteLinkClient,
  batchReorderLinksClient,
} from "@/features/links/services/links.client";
import { resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { getClientFallbackCopy } from "@/shared/i18n/utils/settings-validation-i18n";

/** Encapsulates queued link/social mutations and rollback handling for DashboardPage. */
export function useDashboardActions() {
  const { preview, updateProfile, updateLinks, updateSocials } = usePreview();
  const c = getClientFallbackCopy(resolveLocaleArg());
  const [actionError, setActionError] = useState<string | null>(null);
  const [summaryRefreshTick, setSummaryRefreshTick] = useState(0);
  const batchQueueRef = useRef<Promise<void>>(Promise.resolve());

  const enqueueBatchSave = (
    task: () => Promise<void>,
    fallbackMsg: string,
    onRollback?: (err: unknown) => void
  ) => {
    batchQueueRef.current = batchQueueRef.current
      .catch(() => {})
      .then(async () => {
        try {
          await task();
          setActionError(null);
        } catch (err) {
          onRollback?.(err);
          setActionError(err instanceof Error && err.message ? err.message : fallbackMsg);
        }
      });
  };

  const handleAddLink = async (input: { title: string; url: string; type?: string; platformId?: string | null }) => {
    setActionError(null);
    return new Promise<LinkData>((resolve, reject) => {
      enqueueBatchSave(
        async () => {
          const created = await createLinkClient(input);
          updateLinks((prev) => [...prev, created]);
          setSummaryRefreshTick((n) => n + 1);
          resolve(created);
        },
        "",
        (err) => {
          setActionError(null);
          reject(err instanceof Error ? err : new Error(c.addLinkErr));
        }
      );
    });
  };

  const handleUpdateLink = async (id: string, updated: Partial<LinkData>) => {
    const prevTarget = preview.links.find((l) => l.id === id);
    setActionError(null);
    updateLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...updated } : l)));
    enqueueBatchSave(
      async () => {
        const saved = await updateLinkClient(id, {
          title: updated.title,
          url: updated.url,
          type: updated.type,
          icon: updated.icon,
          isActive: updated.isActive,
          isPinned: updated.isPinned,
          isArchived: updated.isArchived,
          platformId: updated.platformId,
          thumbnailUrl: updated.thumbnailUrl,
          customBgColor: updated.customBgColor,
          customTextColor: updated.customTextColor,
          customBorderColor: updated.customBorderColor,
          customShadow: updated.customShadow,
          bentoSpan: updated.bentoSpan,
          scheduledStart: updated.scheduledStart,
          scheduledEnd: updated.scheduledEnd,
          pinCode: updated.pinCode,
          isSensitive: updated.isSensitive,
          abTestEnabled: updated.abTestEnabled,
          abVariantTitle: updated.abVariantTitle,
          abVariantUrl: updated.abVariantUrl,
        });
        if (saved?.id) {
          updateLinks((prev) => prev.map((l) => (l.id === saved.id ? { ...l, ...saved } : l)));
        }
      },
      c.saveLinkRollback,
      () => {
        if (prevTarget) {
          updateLinks((prev) => prev.map((l) => (l.id === id ? prevTarget : l)));
        }
      }
    );
  };

  const handleDeleteLink = async (id: string) => {
    const removedLink = preview.links.find((l) => l.id === id);
    const removedIndex = preview.links.findIndex((l) => l.id === id);
    setActionError(null);
    updateLinks((prev) => prev.filter((l) => l.id !== id).map((l, idx) => ({ ...l, position: idx })));
    enqueueBatchSave(
      async () => {
        await deleteLinkClient(id);
        setSummaryRefreshTick((n) => n + 1);
      },
      c.deleteLinkRetry,
      () => {
        if (removedLink) {
          updateLinks((prev) => {
            if (prev.some((l) => l.id === removedLink.id)) return prev;
            const copy = [...prev];
            copy.splice(Math.min(Math.max(0, removedIndex), copy.length), 0, removedLink);
            return copy.map((l, idx) => ({ ...l, position: idx }));
          });
        }
      }
    );
  };

  const handleTogglePageActive = async () => {
    const prevState = preview.isPublished;
    const nextState = !prevState;
    setActionError(null);
    updateProfile({ isPublished: nextState });
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: nextState }),
      });
      if (!res.ok) throw new Error("Failed to update publish status");
    } catch {
      updateProfile({ isPublished: prevState });
      setActionError(c.publishStatusErr);
    }
  };

  const handleLinksChange = (newLinks: LinkData[]) => {
    const prevOrder = preview.links.map((l) => l.id);
    setActionError(null);
    updateLinks(newLinks);
    enqueueBatchSave(
      async () => {
        await batchReorderLinksClient({
          links: newLinks.map((l, idx) => ({ id: l.id, position: idx, isActive: l.isActive })),
        });
      },
      c.saveOrderErr,
      () => {
        updateLinks((prev) => {
          const rankMap = new Map(prevOrder.map((id, idx) => [id, idx]));
          return [...prev]
            .sort((a, b) => (rankMap.get(a.id) ?? 9999) - (rankMap.get(b.id) ?? 9999))
            .map((l, idx) => ({ ...l, position: idx }));
        });
      }
    );
  };

  const handleSocialsChange = (newSocials: SocialItem[]) => {
    const previousSocials = preview.socials;
    setActionError(null);
    updateSocials(newSocials);
    enqueueBatchSave(
      async () => {
        const res = await batchReorderLinksClient({ links: [], socials: newSocials });
        if (Array.isArray(res?.socials)) {
          updateSocials(res.socials);
        }
      },
      c.saveSocialsErr,
      () => updateSocials(previousSocials)
    );
  };

  return {
    preview,
    actionError,
    setActionError,
    summaryRefreshTick,
    handleAddLink,
    handleUpdateLink,
    handleDeleteLink,
    handleTogglePageActive,
    handleLinksChange,
    handleSocialsChange,
  };
}
