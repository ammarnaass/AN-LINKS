"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PlatformDTO } from "@/features/links";
import { useTranslation } from "@/shared/i18n";
import {
  deleteAdminPlatform,
  fetchAdminPlatformsCatalog,
  toggleAdminPlatformEnabled,
} from "../services/admin-content.client";

/** Manages the admin supported platforms catalog list, toggle, create/edit modal, and delete actions. */
export function usePlatformsCatalog() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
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
      const { ok, data } = await fetchAdminPlatformsCatalog();
      if (!ok || !data.success) {
        throw new Error(data.error || tRef.current("admin.links.catalogFetchError"));
      }
      setPlatforms(data.platforms || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : tRef.current("admin.links.catalogConnectError"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlatforms();
  }, [fetchPlatforms]);

  const handleToggleEnable = async (platform: PlatformDTO) => {
    setActionLoadingId(platform.id);
    setError(null);
    try {
      const nextEnabled = !platform.isEnabled;
      const { ok, data } = await toggleAdminPlatformEnabled(platform.id, nextEnabled);
      if (!ok || !data.success) {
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
      const { ok, data } = await deleteAdminPlatform(platform.id);
      if (!ok || !data.success) {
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

  return {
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
  };
}
