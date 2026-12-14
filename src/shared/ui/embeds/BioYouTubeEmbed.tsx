"use client";

import React from "react";
import { extractYouTubeEmbedUrl } from "../../utils/media-embed";

export function BioYouTubeEmbed({ title, url }: { title: string; url: string }) {
  const embedUrl = extractYouTubeEmbedUrl(url);
  if (!embedUrl) return null;

  return (
    <div className="w-full my-1.5 overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest/80 shadow-xl">
      {title && (
        <div className="px-3.5 py-2 text-xs font-semibold text-on-surface border-b border-outline-variant/25 flex items-center justify-between bg-surface-container/30">
          <span className="truncate">{title}</span>
          <span className="text-[10px] text-red-400 font-mono">YouTube</span>
        </div>
      )}
      <div className="relative w-full aspect-video">
        <iframe
          src={embedUrl}
          title={title}
          className="absolute inset-0 w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </div>
  );
}
