"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { SOCIAL_ICON_MAP, GenericLinkIcon } from "@/shared/ui";
import type { SocialItem } from "../types/links.types";
import type { NetworkConfig } from "../constants/default-networks";

/** Scrollable grid of social platforms showing active and selected state. */
export function SocialNetworkGrid({
  networks,
  socials,
  selectedNetwork,
  getNetName,
  onSelectNetwork,
}: {
  networks: NetworkConfig[];
  socials: SocialItem[];
  selectedNetwork: string;
  getNetName: (net: NetworkConfig) => string;
  onSelectNetwork: (netId: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-2 pt-1 max-h-72 overflow-y-auto p-1">
      {networks.map((net) => {
        const isConnected = socials.some((s) => s.network.toLowerCase() === net.id.toLowerCase());
        const isSelected = selectedNetwork.toLowerCase() === net.id.toLowerCase();
        const Icon = SOCIAL_ICON_MAP[net.id.toLowerCase()] || GenericLinkIcon;
        return (
          <button
            key={net.id}
            type="button"
            onClick={() => onSelectNetwork(net.id)}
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
  );
}
