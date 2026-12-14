"use client";

import React from "react";
import { extractSpotifyEmbedUrl } from "../../utils/media-embed";

export function BioSpotifyEmbed({ title, url }: { title: string; url: string }) {
  const embedUrl = extractSpotifyEmbedUrl(url);
  if (!embedUrl) return null;

  return (
    <div className="w-full my-1.5 overflow-hidden rounded-2xl border border-outline-variant/30 shadow-xl bg-surface-container-lowest/80">
      <iframe
        src={embedUrl}
        title={title || "Spotify Embed"}
        width="100%"
        height="152"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        className="w-full rounded-2xl"
      />
    </div>
  );
}
