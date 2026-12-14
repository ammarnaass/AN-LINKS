"use client";

import { useEffect } from "react";
import { trackBioProfileView } from "../services/bio.client";

/** Sends a page-view beacon (with fetch fallback) when viewing a public bio profile. */
export function usePageBeacon(isPreview: boolean, username: string) {
  useEffect(() => {
    if (!isPreview && typeof window !== "undefined" && username) {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`/api/views/${encodeURIComponent(username)}`);
      } else {
        void trackBioProfileView(username);
      }
    }
  }, [isPreview, username]);
}
