"use client";

import { useCallback, useEffect, useState } from "react";
import { PlatformDTO, fetchSocialPlatforms } from "@/features/links";
import type { AdminLinkItem } from "../types/admin.types";
import {
  fetchAdminModerationLinks,
  patchAdminModerationLink,
} from "../services/admin-content.client";

/** Fetch, filter, paginate, and moderate links for LinksModerationSubTab. */
export function useLinksModeration(t: (key: string) => string) {
  const [links, setLinks] = useState<AdminLinkItem[]>([]);
  const [platforms, setPlatforms] = useState<PlatformDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [platformId, setPlatformId] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    fetchSocialPlatforms()
      .then(({ ok, data }) => {
        if (!ok) return;
        const d = data as { platforms?: PlatformDTO[] } | PlatformDTO[];
        const list = Array.isArray(d) ? d : d?.platforms;
        if (list) setPlatforms(list);
      })
      .catch(() => {});
  }, []);

  const fetchLinks = useCallback(async () => {
    setIsLoading(true);
    try {
      const { ok, data } = await fetchAdminModerationLinks({
        search: searchQuery,
        platformId,
        status,
        page,
        limit: 15,
      });
      if (ok && data.success) {
        setLinks(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error("Failed to fetch admin links:", err);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, platformId, status, page]);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  const handleUpdateLink = async (
    id: string,
    patch: { isActive?: boolean; isPinned?: boolean; isArchived?: boolean }
  ) => {
    setActionLoadingId(id);
    setActionError(null);
    try {
      const { ok, data } = await patchAdminModerationLink(id, patch);
      if (ok && data.success) {
        setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
      } else {
        setActionError(data.error || t("admin.links.modUpdateError"));
      }
    } catch {
      setActionError(t("admin.links.modNetworkError"));
    } finally {
      setActionLoadingId(null);
    }
  };

  return {
    links,
    platforms,
    total,
    page,
    setPage,
    totalPages,
    isLoading,
    actionLoadingId,
    actionError,
    search,
    setSearch,
    setSearchQuery,
    platformId,
    setPlatformId,
    status,
    setStatus,
    fetchLinks,
    handleUpdateLink,
  };
}
