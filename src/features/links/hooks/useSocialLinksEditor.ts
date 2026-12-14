"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { sanitizeUrl } from "@/shared/utils";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { PlatformDTO, SocialItem } from "../types/links.types";
import { DEFAULT_NETWORKS, type NetworkConfig } from "../constants/default-networks";
import { DEFAULT_PLATFORM_PATTERNS } from "../utils/platform-detector.utils";
import { fetchSocialPlatforms } from "../services/links.client";

/** Manage dynamic social platforms list, URL validation, add/update, delete & reordering state. */
export function useSocialLinksEditor(params: {
  socials: SocialItem[];
  onSocialsChange: (newSocials: SocialItem[]) => void;
  maxSocials: number;
  locale: Locale;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const { socials, onSocialsChange, maxSocials, locale, t } = params;
  const [networks, setNetworks] = useState<NetworkConfig[]>(DEFAULT_NETWORKS);
  const [selectedNetwork, setSelectedNetwork] = useState(DEFAULT_NETWORKS[0].id);
  const [networkUrl, setNetworkUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSocialPlatforms()
      .then(({ ok, data }) => {
        if (!ok) return;
        const json = data as { success?: boolean; platforms?: PlatformDTO[] } | PlatformDTO[];
        const list = Array.isArray(json) ? json : Array.isArray(json?.platforms) ? json.platforms : [];
        if (!active || list.length === 0) return;
        setNetworks(
          list.map((p) => ({
            id: p.slug,
            dbId: p.id,
            name: locale === "ar" ? p.nameAr : p.nameEn || p.slug,
            placeholder: p.urlPlaceholder || `https://${p.slug}.com/...`,
            brandColor: p.brandColor,
          }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [locale]);

  const getNetName = (net: NetworkConfig) => {
    if (locale === "ar") return net.name;
    return DEFAULT_PLATFORM_PATTERNS.find((p) => p.slug === net.id)?.nameEn || net.id;
  };

  const handleSelectNetwork = (netId: string) => {
    setSelectedNetwork(netId);
    setUrlError(null);
    const existing = socials.find((s) => s.network.toLowerCase() === netId.toLowerCase());
    setNetworkUrl(existing ? existing.url : "");
  };

  const handleAddSocial = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    if (!networkUrl.trim()) {
      setUrlError(t("links.enterSocialUrl"));
      return;
    }

    const check = sanitizeUrl(networkUrl);
    if (!check.valid || !check.normalizedUrl) {
      setUrlError(check.error || t("links.invalidSocialUrl"));
      return;
    }
    const cleanUrl = check.normalizedUrl;
    const existingIndex = socials.findIndex((s) => s.network.toLowerCase() === selectedNetwork.toLowerCase());
    const currentNet = networks.find((n) => n.id === selectedNetwork);

    if (existingIndex >= 0) {
      onSocialsChange(
        socials.map((item, idx) =>
          idx === existingIndex ? { ...item, url: cleanUrl, platformId: currentNet?.dbId ?? item.platformId ?? null } : item
        )
      );
      return;
    }
    if (socials.length >= maxSocials) {
      setUrlError(t("links.maxSocialsReached", { max: maxSocials }));
      return;
    }
    onSocialsChange([
      ...socials,
      { id: `social-${Date.now()}`, network: selectedNetwork, url: cleanUrl, position: socials.length, platformId: currentNet?.dbId ?? null },
    ]);
  };

  const handleDelete = (id: string) => {
    onSocialsChange(socials.filter((s) => s.id !== id).map((s, idx) => ({ ...s, position: idx })));
  };

  const handleMoveSocial = (idx: number, dir: "up" | "down") => {
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= socials.length) return;
    const next = [...socials];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    onSocialsChange(next.map((s, i) => ({ ...s, position: i })));
  };

  return {
    networks, selectedNetwork, networkUrl, setNetworkUrl, urlError, setUrlError,
    isReordering, setIsReordering, confirmRemoveOpen, setConfirmRemoveOpen,
    getNetName, handleSelectNetwork, handleAddSocial, handleDelete, handleMoveSocial,
  };
}
