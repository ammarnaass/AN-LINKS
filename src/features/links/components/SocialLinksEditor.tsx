"use client";

import React, { useState, useEffect } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { SocialItem, PlatformDTO } from "../types/links.types";
import { SOCIAL_ICON_MAP, GenericLinkIcon, ConfirmActionModal } from "@/shared/ui";
import { sanitizeUrl } from "@/shared/utils";
import { DEFAULT_NETWORKS, type NetworkConfig } from "../constants/default-networks";
import { DEFAULT_PLATFORM_PATTERNS } from "../services/platform-detector";
import { fetchSocialPlatforms } from "../services/links.client";

interface SocialLinksEditorProps {
  socials: SocialItem[];
  onSocialsChange: (newSocials: SocialItem[]) => void;
  maxSocials?: number;
}

export function SocialLinksEditor({ socials, onSocialsChange, maxSocials = 20 }: SocialLinksEditorProps) {
  const { t, locale } = useTranslation();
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
    return () => { active = false; };
  }, [locale]);

  const getNetName = (net: NetworkConfig) => {
    if (locale === "ar") return net.name;
    const match = DEFAULT_PLATFORM_PATTERNS.find((p) => p.slug === net.id);
    return match?.nameEn || net.id;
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
      const updated = socials.map((item, idx) =>
        idx === existingIndex ? { ...item, url: cleanUrl, platformId: currentNet?.dbId ?? item.platformId ?? null } : item
      );
      onSocialsChange(updated);
    } else {
      if (socials.length >= maxSocials) {
        setUrlError(t("links.maxSocialsReached", { max: maxSocials }));
        return;
      }
      const newSocial: SocialItem = {
        id: `social-${Date.now()}`,
        network: selectedNetwork,
        url: cleanUrl,
        position: socials.length,
        platformId: currentNet?.dbId ?? null,
      };
      onSocialsChange([...socials, newSocial]);
    }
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

  const currentNetObj = networks.find((n) => n.id === selectedNetwork) || networks[0];
  const currentNetName = getNetName(currentNetObj);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-surface-container-low p-4 shadow-lg border border-outline-variant/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">hub</span>
            <h3 className="font-bold text-on-surface text-base">{t("links.socialsTitle")}</h3>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-xs">
              {t("links.socialsCount", { count: socials.length, max: maxSocials })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsReordering(!isReordering)}
            className="flex items-center gap-1 text-on-surface-variant hover:text-primary text-xs transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
            <span>{isReordering ? t("links.saveOrder") : t("links.reorderIcons")}</span>
          </button>
        </div>

        {isReordering && socials.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-outline-variant/20">
            {socials.map((s, idx) => {
              const matched = networks.find((n) => n.id === s.network);
              return (
                <div key={s.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-container text-xs">
                  <span className="font-semibold">{matched ? getNetName(matched) : s.network}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleMoveSocial(idx, "up")} disabled={idx === 0} className="p-1 rounded hover:bg-surface-container-high disabled:opacity-30" aria-label={t("links.moveUpShort")}><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => handleMoveSocial(idx, "down")} disabled={idx === socials.length - 1} className="p-1 rounded hover:bg-surface-container-high disabled:opacity-30" aria-label={t("links.moveDownShort")}><ArrowDown className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-2 pt-1 max-h-72 overflow-y-auto p-1">
          {networks.map((net) => {
            const isConnected = socials.some((s) => s.network.toLowerCase() === net.id.toLowerCase());
            const isSelected = selectedNetwork.toLowerCase() === net.id.toLowerCase();
            const Icon = SOCIAL_ICON_MAP[net.id.toLowerCase()] || GenericLinkIcon;
            return (
              <button
                key={net.id}
                type="button"
                onClick={() => handleSelectNetwork(net.id)}
                className={`flex flex-col items-center p-2.5 rounded-xl transition-all border ${
                  isSelected
                    ? "bg-surface-container-high border-primary shadow-[0_0_12px_rgba(78,222,163,0.2)]"
                    : "bg-surface-container border-outline-variant/20 hover:bg-surface-container-high hover:border-outline-variant/40"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center mb-1.5 transition-transform ${isSelected ? "scale-110" : ""}`}
                  style={net.brandColor ? { color: net.brandColor } : undefined}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium text-on-surface truncate w-full text-center">{getNetName(net)}</span>
                <span className={`text-[10px] mt-0.5 font-semibold ${isConnected ? "text-primary" : "text-on-surface-variant/50"}`}>
                  {isConnected ? t("links.socialActive") : t("links.socialAdd")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleAddSocial} className="rounded-xl bg-surface-container p-4 border border-outline-variant/30 shadow-md space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[18px]">edit_link</span>
            <span>{t("links.updateSocial", { name: currentNetName })}</span>
          </span>
          {socials.some((s) => s.network.toLowerCase() === selectedNetwork.toLowerCase()) && (
            <button
              type="button"
              onClick={() => setConfirmRemoveOpen(true)}
              className="text-xs text-error hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t("links.removeSocial")}</span>
            </button>
          )}
        </div>

        {urlError && <p className="text-xs text-error font-semibold">{urlError}</p>}

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder={currentNetObj.placeholder}
            value={networkUrl}
            onChange={(e) => { setNetworkUrl(e.target.value); setUrlError(null); }}
            dir="ltr"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 text-on-surface placeholder-on-surface-variant/40 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary text-start"
          />
          <button type="submit" className="px-5 py-2.5 bg-primary-container hover:bg-primary text-on-primary font-bold rounded-xl text-sm transition shadow-md shrink-0 flex items-center justify-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>{t("links.saveSocial")}</span>
          </button>
        </div>
      </form>

      <ConfirmActionModal
        isOpen={confirmRemoveOpen}
        title={t("links.removeSocialConfirmTitle")}
        description={t("links.removeSocialConfirmDesc", { name: currentNetName })}
        confirmLabel={t("links.removeSocial")}
        onClose={() => setConfirmRemoveOpen(false)}
        onConfirm={() => {
          const item = socials.find((s) => s.network.toLowerCase() === selectedNetwork.toLowerCase());
          if (item) handleDelete(item.id);
          setConfirmRemoveOpen(false);
        }}
      />
    </div>
  );
}
