"use client";

import { useEffect, useState } from "react";
import { unlockBioGatedMedia } from "../services/bio.client";

/** Verifies local gated media unlock tokens and syncs unlock events. */
export function useBioGatedMedia(productId: string) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const verifyStoredToken = () => {
      const token = typeof window !== "undefined"
        ? localStorage.getItem(`anlinks_media_token_${productId}`)
        : null;

      if (!token) {
        setIsLoading(false);
        return;
      }

      unlockBioGatedMedia(productId, token)
        .then(({ data }) => {
          if (data.success && data.unlocked && data.mediaUrl) {
            setIsUnlocked(true);
            setMediaUrl(data.mediaUrl);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    };

    verifyStoredToken();
    const onUnlocked = (e: Event) => {
      const custom = e as CustomEvent<{ productId?: string }>;
      if (custom.detail?.productId === productId) verifyStoredToken();
    };
    window.addEventListener("anlinks-media-unlocked", onUnlocked);
    return () => window.removeEventListener("anlinks-media-unlocked", onUnlocked);
  }, [productId]);

  return { isUnlocked, mediaUrl, isLoading };
}
