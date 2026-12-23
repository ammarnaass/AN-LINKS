"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Globe, Lock, ShieldAlert } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { LinkItem } from "../types/bio.types";
import { resolveBioLinkCardAppearance } from "../utils/bio-link-style.utils";
import { BioSectionHeader, BioYouTubeEmbed, BioSpotifyEmbed } from "./BioMediaEmbeds";
import { LinkGateModal } from "./LinkGateModal";

export type { LinkItem };

export interface LinkButtonProps {
  link: LinkItem;
  themeKey?: string;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  accentColor?: string | null;
  buttonShadow?: string | null;
  buttonClass?: string;
  buttonHeightClass?: string;
  buttonAlignClass?: string;
  baseStyleProps?: React.CSSProperties;
  isPreview?: boolean;
  highlightBadge?: string | null;
}

function LinkInner({
  link,
  highlightBadge,
  centerText = false,
}: {
  link: LinkItem;
  highlightBadge?: string | null;
  centerText?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-primary-container/20 to-transparent opacity-40 group-hover:opacity-100 transition-opacity pointer-events-none" />
      <div className="relative flex items-center gap-3.5 min-w-0 z-10">
        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary-container/80 text-on-primary-container flex items-center justify-center shadow-md group-hover:scale-110 transition-transform overflow-hidden">
          {link.thumbnailUrl ? (
            <Image unoptimized width={40} height={40} src={link.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Globe className="w-5 h-5" />
          )}
        </div>
        <div className={`flex flex-col truncate flex-1 ${centerText ? "items-center text-center" : "text-start"}`}>
          <div className={`flex items-center gap-2 truncate ${centerText ? "justify-center" : ""}`}>
            <span className="font-semibold text-sm sm:text-base text-inherit group-hover:text-primary transition-colors truncate">
              {link.title}
            </span>
            {highlightBadge && (
              <span className="px-2 py-0.5 rounded-md bg-primary/15 text-primary text-[10px] font-bold border border-primary/20 shrink-0">
                {highlightBadge}
              </span>
            )}
            {link.hasPin && (
              <span title={t("bio.pinProtectedTitle")} className="text-amber-600 dark:text-amber-400 shrink-0">
                <Lock className="w-3.5 h-3.5" />
              </span>
            )}
            {link.isSensitive && (
              <span title={t("bio.sensitiveTitle")} className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[9px] font-bold shrink-0 flex items-center gap-0.5">
                <ShieldAlert className="w-2.5 h-2.5" />
                <span>+18</span>
              </span>
            )}
          </div>
          {link.url && !link.hasPin && !link.isSensitive && (
            <span className="text-[11px] text-inherit opacity-75 truncate" dir="ltr">
              {link.url.replace(/^https?:\/\//, "")}
            </span>
          )}
        </div>
      </div>
      <div className="relative z-10 w-8 h-8 rounded-full bg-surface-container/80 flex items-center justify-center text-primary rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1 transition-transform shrink-0">
        <ArrowLeft className="w-4 h-4 ltr:rotate-180" />
      </div>
    </>
  );
}

export function LinkButton({
  link,
  themeKey = "layanDark",
  buttonStyle,
  borderRadius,
  accentColor,
  buttonShadow,
  buttonClass,
  buttonHeightClass = "py-4",
  buttonAlignClass = "",
  baseStyleProps,
  isPreview = false,
  highlightBadge,
}: LinkButtonProps) {
  const [isGateOpen, setIsGateOpen] = useState(false);

  if (link.type === "HEADER") {
    return <BioSectionHeader title={link.title} />;
  }
  if (!link.hasPin && !link.isSensitive) {
    if (link.type === "YOUTUBE") {
      return <BioYouTubeEmbed title={link.title} url={link.url} />;
    }
    if (link.type === "SPOTIFY") {
      return <BioSpotifyEmbed title={link.title} url={link.url} />;
    }
  }

  const { resolvedRadius, resolvedButtonClass, shadowClass, customStyle } = resolveBioLinkCardAppearance({
    link,
    themeKey,
    buttonStyle,
    borderRadius,
    accentColor,
    buttonShadow,
    buttonClass,
    baseStyleProps,
  });

  const centerText = buttonAlignClass.includes("text-center");
  const content = (
    <div
      className={`group relative w-full px-4 ${buttonHeightClass} flex items-center justify-between transition-all duration-300 transform hover:-translate-y-0.5 active:scale-[0.99] overflow-hidden border border-outline-variant/25 ${resolvedRadius} ${resolvedButtonClass} ${shadowClass}`}
      style={customStyle}
    >
      <LinkInner link={link} highlightBadge={highlightBadge} centerText={centerText} />
    </div>
  );

  if (isPreview) return <div className="w-full cursor-pointer">{content}</div>;

  if (link.hasPin || link.isSensitive) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIsGateOpen(true)}
          className={`block w-full text-start focus:outline-none focus:ring-2 focus:ring-primary ${resolvedRadius}`}
        >
          {content}
        </button>
        <LinkGateModal
          isOpen={isGateOpen}
          onClose={() => setIsGateOpen(false)}
          linkId={link.id}
          linkTitle={link.title}
          hasPin={Boolean(link.hasPin)}
          isSensitive={Boolean(link.isSensitive)}
        />
      </>
    );
  }

  return (
    <Link
      href={`/go/${link.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`block w-full focus:outline-none focus:ring-2 focus:ring-primary ${resolvedRadius}`}
    >
      {content}
    </Link>
  );
}
