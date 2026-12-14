"use client";

import React from "react";
import {
  extractYouTubeEmbedUrl,
  extractSpotifyEmbedUrl,
} from "../../utils/media-embed";

interface PhoneLinkEmbedCardProps {
  title: string;
  url: string;
  type?: string;
  hasPin?: boolean;
  isSensitive?: boolean;
}

export function PhoneLinkEmbedCard({
  title,
  url,
  type,
  hasPin,
  isSensitive,
}: PhoneLinkEmbedCardProps) {
  if (type === "HEADER") {
    return (
      <div className="w-full my-2 flex items-center justify-center gap-2">
        <div className="h-[1px] flex-1 bg-white/10" />
        <span className="text-[10px] font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-surface-container-high/70 text-on-surface border border-white/10 shadow-xs truncate max-w-[200px]">
          {title}
        </span>
        <div className="h-[1px] flex-1 bg-white/10" />
      </div>
    );
  }

  if (!hasPin && !isSensitive && type === "YOUTUBE") {
    const embedUrl = extractYouTubeEmbedUrl(url);
    if (!embedUrl) return null;
    return (
      <div className="w-full my-1.5 overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-md">
        {title && (
          <div className="px-2.5 py-1 text-[10px] font-semibold text-on-surface border-b border-white/10 flex items-center justify-between bg-surface-container/30">
            <span className="truncate">{title}</span>
            <span className="text-[9px] text-red-400 font-mono">YouTube</span>
          </div>
        )}
        <div className="relative w-full aspect-video">
          <iframe
            src={embedUrl}
            title={title}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            loading="lazy"
          />
        </div>
      </div>
    );
  }

  if (!hasPin && !isSensitive && type === "SPOTIFY") {
    const embedUrl = extractSpotifyEmbedUrl(url);
    if (!embedUrl) return null;
    return (
      <div className="w-full my-1.5 overflow-hidden rounded-xl border border-white/10 shadow-md bg-black/40">
        <iframe
          src={embedUrl}
          width="100%"
          height="80"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="w-full rounded-xl"
        />
      </div>
    );
  }

  return null;
}
