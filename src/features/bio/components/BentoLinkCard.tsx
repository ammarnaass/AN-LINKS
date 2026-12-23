"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpLeft, Globe, Lock, ShieldAlert } from "lucide-react";
import { LinkItem } from "../types/bio.types";
import { resolveBioLinkCardAppearance } from "../utils/bio-link-style.utils";
import { BioSectionHeader, BioSpotifyEmbed, BioYouTubeEmbed } from "./BioMediaEmbeds";
import { LinkGateModal } from "./LinkGateModal";

const SPAN_CLASS_MAP: Record<string, string> = {
  "1x1": "col-span-1 row-span-1",
  "2x1": "col-span-2 row-span-1",
  "1x2": "col-span-1 sm:col-span-2 row-span-2",
  "2x2": "col-span-2 sm:col-span-4 row-span-2",
};

const PREVIEW_SPAN_CLASS_MAP: Record<string, string> = {
  "1x1": "col-span-1 row-span-1",
  "2x1": "col-span-2 row-span-1",
  "1x2": "col-span-1 row-span-2",
  "2x2": "col-span-2 row-span-2",
};

interface BentoLinkCardProps {
  link: LinkItem;
  themeKey?: string;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  accentColor?: string | null;
  buttonShadow?: string | null;
  buttonClass?: string;
  baseStyleProps?: React.CSSProperties;
  isPreview?: boolean;
}

export function BentoLinkCard({
  link,
  themeKey = "layanDark",
  buttonStyle,
  borderRadius,
  accentColor,
  buttonShadow,
  buttonClass,
  baseStyleProps,
  isPreview = false,
}: BentoLinkCardProps) {
  const [isGateOpen, setIsGateOpen] = useState(false);

  if (link.type === "HEADER") {
    return (
      <div className="col-span-full py-1">
        <BioSectionHeader title={link.title} />
      </div>
    );
  }
  if (!link.hasPin && !link.isSensitive) {
    if (link.type === "YOUTUBE") {
      return (
        <div className="col-span-full">
          <BioYouTubeEmbed title={link.title} url={link.url} />
        </div>
      );
    }
    if (link.type === "SPOTIFY") {
      return (
        <div className="col-span-full">
          <BioSpotifyEmbed title={link.title} url={link.url} />
        </div>
      );
    }
  }

  const spanMap = isPreview ? PREVIEW_SPAN_CLASS_MAP : SPAN_CLASS_MAP;
  const spanKey = link.bentoSpan && spanMap[link.bentoSpan] ? link.bentoSpan : "1x1";
  const spanClass = spanMap[spanKey];
  const isTall = spanKey === "1x2" || spanKey === "2x2";
  const { resolvedRadius, resolvedButtonClass: resolvedClass, shadowClass, customStyle } =
    resolveBioLinkCardAppearance({
      link,
      themeKey,
      buttonStyle,
      borderRadius,
      accentColor,
      buttonShadow,
      buttonClass,
      baseStyleProps,
    });

  const inner = (
    <div
      className={`group relative w-full h-full p-3.5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 overflow-hidden border border-outline-variant/25 ${resolvedRadius} ${resolvedClass} ${shadowClass}`}
      style={customStyle}
    >
      {link.thumbnailUrl && isTall && (
        <Image
          unoptimized
          width={320}
          height={320}
          src={link.thumbnailUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:scale-105 transition-transform pointer-events-none"
        />
      )}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="w-9 h-9 rounded-xl bg-primary-container/80 text-on-primary-container flex items-center justify-center overflow-hidden shadow">
          {link.thumbnailUrl ? (
            <Image unoptimized width={36} height={36} src={link.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Globe className="w-4 h-4" />
          )}
        </div>
        <div className="flex items-center gap-1">
          {link.hasPin && <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
          {link.isSensitive && <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
          <span className="w-7 h-7 rounded-full bg-surface-container/80 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
            <ArrowUpLeft className="w-3.5 h-3.5 ltr:rotate-90" />
          </span>
        </div>
      </div>

      <div className="relative z-10 text-start mt-2">
        <p className="font-bold text-xs sm:text-sm text-inherit group-hover:text-primary transition-colors line-clamp-2">
          {link.title}
        </p>
        {link.url && !link.hasPin && !link.isSensitive && (
          <span className="text-[10px] text-inherit opacity-75 truncate block mt-0.5" dir="ltr">
            {link.url.replace(/^https?:\/\//, "")}
          </span>
        )}
      </div>
    </div>
  );

  if (isPreview) return <div className={`${spanClass} h-full cursor-pointer`}>{inner}</div>;

  if (link.hasPin || link.isSensitive) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIsGateOpen(true)}
          className={`${spanClass} w-full h-full text-start cursor-pointer`}
        >
          {inner}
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
      className={`${spanClass} block w-full h-full`}
    >
      {inner}
    </Link>
  );
}
