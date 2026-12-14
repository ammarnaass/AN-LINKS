"use client";

import React from "react";
import { Link2, Heading, Music } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { LinkType } from "../types/links.types";
import { YoutubeIcon } from "@/shared/ui";

const LINK_TYPE_OPTIONS: Array<{ type: LinkType; labelKey: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { type: "LINK", labelKey: "links.regularLink", Icon: Link2 },
  { type: "HEADER", labelKey: "links.sectionHeader", Icon: Heading },
  { type: "YOUTUBE", labelKey: "links.youtube", Icon: YoutubeIcon },
  { type: "SPOTIFY", labelKey: "links.spotify", Icon: Music },
];

/** Segmented tabs selecting LINK, HEADER, YOUTUBE, or SPOTIFY entry mode. */
export function LinkTypeSelectorTabs({
  linkType,
  onSelect,
}: {
  linkType: LinkType;
  onSelect: (nextType: LinkType) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-1.5 p-1 bg-surface-container-high rounded-xl border border-outline-variant/30">
      {LINK_TYPE_OPTIONS.map(({ type, labelKey, Icon }) => (
        <button
          key={type}
          type="button"
          onClick={() => onSelect(type)}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            linkType === type ? "bg-primary text-on-primary shadow-xs" : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          <span>{t(labelKey)}</span>
        </button>
      ))}
    </div>
  );
}
