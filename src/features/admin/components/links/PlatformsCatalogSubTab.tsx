"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PlatformDTO } from "@/features/links/types/links.types";
import { AppCard, AppButton, ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { Plus, RefreshCw } from "lucide-react";
import { PlatformModal } from "./PlatformModal";
import { PlatformsTable } from "./PlatformsTable";

export function PlatformsCatalogSubTab() {
  const { t, locale, direction } = useTranslation();
  const [platforms, setPlatforms] = useState<PlatformDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState<PlatformDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformDTO | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchPlatforms = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/platforms");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("admin.links.catalogFetchError"));
      }
      setPlatforms(data.platforms || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("admin.links.catalogConnectError"));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchPlatforms();
  }, [fetchPlatforms]);

  const handleToggleEnable = async (platform: PlatformDTO) => {
    setActionLoadingId(platform.id);
    setError(null);
    try {
      const nextEnabled = !platform.isEnabled;
      const res = await fetch(`/api/admin/platforms/${platform.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("admin.links.catalogUpdateError"));
      }
      setPlatforms((prev) =>
        prev.map((p) => (p.id === platform.id ? { ...p, isEnabled: nextEnabled } : p))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("admin.links.catalogUpdateError"));
    } finally {
      setActionLoadingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const platform = deleteTarget;
    setActionLoadingId(platform.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/platforms/${platform.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("admin.links.catalogDeleteError"));
      }
      setPlatforms((prev) => prev.filter((p) => p.id !== platform.id));
      setDeleteTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("admin.links.catalogDeleteError"));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSaved = (saved: PlatformDTO) => {
    setPlatforms((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) return prev.map((p) => (p.id === saved.id ? saved : p));
      return [...prev, saved];
    });
  };

  const displayName = (p: PlatformDTO | null) =>
    !p ? "" : locale === "ar" ? p.nameAr : p.nameEn || p.nameAr;

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-surface-container-low p-4 rounded-2xl border border-outline-variant/30">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-on-surface">
            {t("admin.links.catalogTitle").replace("{count}", String(platforms.length))}
          </h2>
          <p className="text-xs text-on-surface-variant">{t("admin.links.catalogSubtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <AppButton
            variant="ghost"
            size="sm"
            onClick={fetchPlatforms}
            disabled={isLoading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}
          >
            {t("admin.shell.refresh")}
          </AppButton>
          <AppButton
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingPlatform(null);
              setModalOpen(true);
            }}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            {t("admin.links.addPlatformBtn")}
          </AppButton>
        </div>
      </div>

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
