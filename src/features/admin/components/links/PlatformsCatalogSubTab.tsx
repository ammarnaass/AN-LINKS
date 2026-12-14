"use client";

import React from "react";
import { PlatformDTO } from "@/features/links";
import { AppCard, ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { usePlatformsCatalog } from "../../hooks/usePlatformsCatalog";
import { PlatformModal } from "./PlatformModal";
import { PlatformsTable } from "./PlatformsTable";
import { PlatformsCatalogToolbar } from "./PlatformsCatalogToolbar";

export function PlatformsCatalogSubTab() {
  const { t, locale, direction } = useTranslation();
  const {
    platforms,
    isLoading,
    error,
    modalOpen,
    setModalOpen,
    editingPlatform,
    setEditingPlatform,
    deleteTarget,
    setDeleteTarget,
    actionLoadingId,
    fetchPlatforms,
    handleToggleEnable,
    confirmDelete,
    handleSaved,
  } = usePlatformsCatalog();

  const displayName = (p: PlatformDTO | null) =>
    !p ? "" : locale === "ar" ? p.nameAr : p.nameEn || p.nameAr;

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <PlatformsCatalogToolbar
        title={t("admin.links.catalogTitle").replace("{count}", String(platforms.length))}
        subtitle={t("admin.links.catalogSubtitle")}
        refreshLabel={t("admin.shell.refresh")}
        addLabel={t("admin.links.addPlatformBtn")}
        isLoading={isLoading}
        onRefresh={fetchPlatforms}
        onAdd={() => {
          setEditingPlatform(null);
          setModalOpen(true);
        }}
      />

      {error && (
        <div className="p-4 rounded-xl bg-error/10 text-error border border-error/20 text-xs">
          {error}
        </div>
      )}

      <AppCard className="p-0 overflow-hidden border border-outline-variant/30">
        <PlatformsTable
          platforms={platforms}
          isLoading={isLoading}
          actionLoadingId={actionLoadingId}
          onToggleEnable={handleToggleEnable}
          onEdit={(p) => {
            setEditingPlatform(p);
            setModalOpen(true);
          }}
          onDelete={(p) => setDeleteTarget(p)}
        />
      </AppCard>

      <PlatformModal
        isOpen={modalOpen}
        platform={editingPlatform}
        onClose={() => {
          setModalOpen(false);
          setEditingPlatform(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmActionModal
        isOpen={Boolean(deleteTarget)}
        title={t("admin.links.catalogDeleteConfirm").replace("{name}", displayName(deleteTarget))}
        description={t("admin.links.catalogDeleteDesc")}
        confirmLabel={t("common.delete")}
        isLoading={Boolean(deleteTarget && actionLoadingId === deleteTarget.id)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
