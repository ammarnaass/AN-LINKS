"use client";

import React, { useState, useRef } from "react";
import { Smartphone, AlertCircle, X } from "lucide-react";
import {
  LinkEditor,
  SocialLinksEditor,
  MobilePreview,
  DashboardHeader,
  LinksFilterTabs,
  LinkData,
  SocialItem,
} from "@/features/links";
import {
  usePreview,
  DashboardSummaryStrip,
} from "@/features/dashboard";
import { MobilePhoneDrawer } from "@/features/appearance";
import {
  createLinkClient,
  updateLinkClient,
  deleteLinkClient,
  batchReorderLinksClient,
} from "@/features/links/services/links.client";

export default function DashboardPage() {
  const { preview, updateProfile, updateLinks, updateSocials } = usePreview();
  const [filter, setFilter] = useState<"all" | "active" | "draft">("all");
  const [servicesCount, setServicesCount] = useState(0);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const batchQueueRef = useRef<Promise<void>>(Promise.resolve());

  const enqueueBatchSave = (task: () => Promise<void>, fallbackMsg: string, onRollback?: () => void) => {
    batchQueueRef.current = batchQueueRef.current
      .catch(() => { })
      .then(async () => {
        try {
          await task();
          setActionError(null);
        } catch {
          onRollback?.();
          setActionError(fallbackMsg);
        }
      });
  };

  const handleAddLink = async (input: { title: string; url: string; type?: string; platformId?: string | null; category?: string }) => {
    setActionError(null);
    return new Promise<LinkData>((resolve, reject) => {
      enqueueBatchSave(
        async () => {
          const created = await createLinkClient(input);
          updateLinks((prev) => [...prev, created]);
          resolve(created);
        },
        "تعذر إضافة الرابط الجديد.",
        () => reject(new Error("تعذر إضافة الرابط"))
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
      "تعذر حفظ تعديلات الرابط. تم التراجع عن التغيير.",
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
        let latestAfterDelete: LinkData[] = [];
        updateLinks((prev) => {
          latestAfterDelete = prev.map((l, idx) => ({ ...l, position: idx }));
          return latestAfterDelete;
        });
        await batchReorderLinksClient({
          links: latestAfterDelete.map((l, idx) => ({ id: l.id, position: idx, isActive: l.isActive })),
        });
      },
      "تعذر حذف الرابط. يرجى المحاولة مرة أخرى.",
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
      setActionError("تعذر تحديث حالة نشر الصفحة.");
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
      "تعذر حفظ ترتيب الروابط الجديد.",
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
      "تعذر حفظ شبكات التواصل الاجتماعي.",
      () => updateSocials(previousSocials)
    );
  };

  const links = preview.links;
  const activeCount = links.filter((l) => l.isActive).length;
  const draftCount = links.filter((l) => !l.isActive).length;

  return (
    <div className="space-y-5">
      {(actionError || preview.fetchError) && (
        <div
          role="alert"
          className="p-3 rounded-2xl bg-error-container/20 border border-error/40 text-error text-xs font-bold flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError || preview.fetchError}</span>
          </span>
          <button type="button" onClick={() => setActionError(null)} aria-label="إغلاق التنبيه">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!preview.isLoaded ? (
        <div className="h-24 bg-surface-container-high rounded-2xl animate-pulse" />
      ) : (
        <DashboardHeader
          displayName={preview.displayName}
          avatarUrl={preview.avatarUrl}
          username={preview.username}
          badgeEnabled={preview.badgeEnabled}
          isPageActive={preview.isPublished}
          onTogglePageActive={handleTogglePageActive}
        />
      )}

      <DashboardSummaryStrip onServicesCount={setServicesCount} />

      {!preview.isLoaded ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-7 h-96 bg-surface-container-low rounded-2xl" />
          <div className="lg:col-span-5 h-96 bg-surface-container-low rounded-2xl hidden lg:block" />
        </div>
      ) : (
        <>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 space-y-6">
          <LinksFilterTabs
            filter={filter}
            onFilterChange={setFilter}
            activeCount={activeCount}
            draftCount={draftCount}
          />

          <LinkEditor
            links={links}
            onLinksChange={handleLinksChange}
            onAddLink={handleAddLink}
            onUpdateLink={handleUpdateLink}
            onDeleteLink={handleDeleteLink}
            filter={filter}
          />

          <SocialLinksEditor socials={preview.socials} onSocialsChange={handleSocialsChange} />
        </section>

        <section className="lg:col-span-5 hidden lg:block">
          <MobilePreview
            profile={preview}
            username={preview.username}
            links={links}
            socials={preview.socials}
            servicesCount={servicesCount}
          />
        </section>
      </div>

      <button
        type="button"
        onClick={() => setShowMobilePreview(true)}
        className="lg:hidden fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold shadow-xl hover:brightness-110 transition cursor-pointer"
      >
        <Smartphone className="w-4 h-4" />
        <span>معاينة</span>
      </button>

      <MobilePhoneDrawer isOpen={showMobilePreview} onClose={() => setShowMobilePreview(false)} preview={preview} />
        </>
      )}
    </div>
  );
}
