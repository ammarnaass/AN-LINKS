"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { AffiliateLinkDTO } from "../types/creator-affiliate.types";
import { createAffiliateLink, fetchAffiliateLinks } from "../services/affiliate.client";

/** Manages creator affiliate link list, creation form, and clipboard copy feedback. */
export function useAffiliateLinks() {
  const { t } = useTranslation();
  const [links, setLinks] = useState<AffiliateLinkDTO[]>([]);
  const [creatorUsername, setCreatorUsername] = useState("");
  const [affiliateCode, setAffiliateCode] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAffiliateLinks()
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data.success) {
          setLinks(data.links || []);
        } else {
          setError(data.error || t("affiliate.loadLinksError"));
        }
      })
      .catch(() => {
        if (active) setError(t("affiliate.loadLinksNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const { ok, data } = await createAffiliateLink({
        creatorUsername,
        affiliateCode,
        targetType: "BIO",
      });
      if (!ok || !data.success || !data.link) {
        setError(data.error || t("affiliate.createLinkError"));
        return;
      }
      setLinks((prev) => [data.link!, ...prev]);
      setCreatorUsername("");
      setAffiliateCode("");
    } catch {
      setError(t("affiliate.networkError"));
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return {
    links,
    creatorUsername,
    setCreatorUsername,
    affiliateCode,
    setAffiliateCode,
    copiedId,
    loading,
    creating,
    error,
    handleCreate,
    handleCopy,
  };
}
