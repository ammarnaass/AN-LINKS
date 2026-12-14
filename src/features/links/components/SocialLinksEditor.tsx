"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { SocialItem } from "../types/links.types";
import { ConfirmActionModal } from "@/shared/ui";
import { SocialNetworkGrid } from "./SocialNetworkGrid";
import { SocialReorderingList } from "./SocialReorderingList";
import { useSocialLinksEditor } from "../hooks/useSocialLinksEditor";

interface SocialLinksEditorProps {
  socials: SocialItem[];
  onSocialsChange: (newSocials: SocialItem[]) => void;
  maxSocials?: number;
}

export function SocialLinksEditor({ socials, onSocialsChange, maxSocials = 20 }: SocialLinksEditorProps) {
  const { t, locale } = useTranslation();
  const {
    networks, selectedNetwork, networkUrl, setNetworkUrl, urlError, setUrlError,
    isReordering, setIsReordering, confirmRemoveOpen, setConfirmRemoveOpen,
    getNetName, handleSelectNetwork, handleAddSocial, handleDelete, handleMoveSocial,
  } = useSocialLinksEditor({ socials, onSocialsChange, maxSocials, locale, t });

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

        {isReordering && (
          <SocialReorderingList socials={socials} networks={networks} getNetName={getNetName} onMove={handleMoveSocial} />
        )}

        <SocialNetworkGrid
          networks={networks}
          socials={socials}
          selectedNetwork={selectedNetwork}
          getNetName={getNetName}
          onSelectNetwork={handleSelectNetwork}
        />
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
