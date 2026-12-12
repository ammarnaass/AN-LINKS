"use client";

import React from "react";
import { Link2, Heading, Music } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { LinkType } from "../types/links.types";
import { YoutubeIcon } from "@/shared/ui";
import { AiLinkSuggestButton } from "./AiLinkSuggestButton";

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

/** Title and URL inputs for adding a link or section header. */
export function LinkUrlTitleFields({
  linkType,
  newTitle,
  newUrl,
  onTitleChange,
  onUrlChange,
}: {
  linkType: LinkType;
  newTitle: string;
  newUrl: string;
  onTitleChange: (val: string) => void;
  onUrlChange: (val: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="add-link-title-input" className="block text-xs font-medium text-on-surface-variant">
            {linkType === "HEADER" ? t("links.titleLabelHeader") : t("links.titleLabelLink")}
          </label>
          {linkType !== "HEADER" && <AiLinkSuggestButton url={newUrl} onSuggest={onTitleChange} />}
        </div>
        <input
          id="add-link-title-input"
          type="text"
          placeholder={linkType === "HEADER" ? t("links.titlePlaceholderHeader") : t("links.titlePlaceholderLink")}
          value={newTitle}
          onChange={(e) => onTitleChange(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 text-on-surface placeholder-on-surface-variant/50 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          required
        />
      </div>

      {linkType !== "HEADER" ? (
        <div>
          <label htmlFor="add-link-url-input" className="block text-xs font-medium text-on-surface-variant mb-1">
            {linkType === "YOUTUBE"
              ? t("links.urlLabelYoutube")
              : linkType === "SPOTIFY"
                ? t("links.urlLabelSpotify")
                : t("links.urlLabelDefault")}
          </label>
          <input
            id="add-link-url-input"
            type="text"
            placeholder={
              linkType === "YOUTUBE"
                ? "youtube.com/watch?v=..."
                : linkType === "SPOTIFY"
                  ? "open.spotify.com/track/..."
                  : "store.example.com"
            }
            value={newUrl}
            onChange={(e) => onUrlChange(e.target.value)}
            dir="ltr"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 text-on-surface placeholder-on-surface-variant/50 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary text-start"
            required
          />
        </div>
      ) : (
        <div className="flex items-center text-xs text-on-surface-variant bg-surface-container-high/40 p-3 rounded-xl border border-outline-variant/20">
          <span>{t("links.headerNote")}</span>
        </div>
      )}
    </div>
  );
}
