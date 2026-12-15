import type { LinkData } from "@/features/links";

/** Extract updatable link patch payload without duplicating property mapping inline. */
export function buildLinkUpdatePatch(updated: Partial<LinkData>): Partial<LinkData> {
  return {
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
  };
}

/** Restore links array to a prior order snapshot while appending any concurrent additions. */
export function restoreLinkOrder(prev: LinkData[], prevOrder: string[]): LinkData[] {
  const rankMap = new Map(prevOrder.map((id, idx) => [id, idx]));
  return [...prev]
    .sort((a, b) => (rankMap.get(a.id) ?? 9999) - (rankMap.get(b.id) ?? 9999))
    .map((l, idx) => ({ ...l, position: idx }));
}

/** Runs an optimistic save sequentially through a shared promise queue with rollback error reporting. */
export function queueSerializedBatchSave(
  queueRef: { current: Promise<void> },
  task: () => Promise<void>,
  fallbackMsg: string,
  setActionError: (msg: string | null) => void,
  onRollback?: (err: unknown) => void
) {
  queueRef.current = queueRef.current
    .catch(() => {})
    .then(async () => {
      try {
        await task();
        setActionError(null);
      } catch (err) {
        onRollback?.(err);
        if (fallbackMsg) {
          setActionError(err instanceof Error && err.message ? err.message : fallbackMsg);
        }
      }
    });
}

/** Reinserts an optimistically deleted link back at its prior index upon rollback. */
export function reinsertDeletedLinkSnapshot(
  prev: LinkData[],
  removedLink: LinkData | undefined,
  removedIndex: number
): LinkData[] {
  if (!removedLink || prev.some((l) => l.id === removedLink.id)) return prev;
  const copy = [...prev];
  copy.splice(Math.min(Math.max(0, removedIndex), copy.length), 0, removedLink);
  return copy.map((l, idx) => ({ ...l, position: idx }));
}
