"use client";

import React, { useState } from "react";
import { Smartphone, AlertCircle, X } from "lucide-react";
import {
  LinkEditor,
  SocialLinksEditor,
  MobilePreview,
  DashboardHeader,
  LinksFilterTabs,
} from "@/features/links";
import { DashboardSummaryStrip } from "@/features/dashboard";
import { useDashboardActions } from "@/features/dashboard/hooks/useDashboardActions";
import { MobilePhoneDrawer } from "@/features/appearance";
import { useTranslation } from "@/shared/i18n";

export default function DashboardPage() {
  const { t } = useTranslation();
  const {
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
  } = useDashboardActions();
  const [filter, setFilter] = useState<"all" | "active" | "draft">("all");
  const [servicesCount, setServicesCount] = useState(0);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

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
          <button type="button" onClick={() => setActionError(null)} aria-label={t("dashboard.closeAlert")}>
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

      <DashboardSummaryStrip onServicesCount={setServicesCount} refreshTrigger={summaryRefreshTick} />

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
            className="lg:hidden fixed bottom-5 end-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold shadow-xl hover:brightness-110 transition cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>{t("dashboard.previewShort")}</span>
          </button>

          <MobilePhoneDrawer isOpen={showMobilePreview} onClose={() => setShowMobilePreview(false)} preview={preview} />
        </>
      )}
    </div>
  );
}
