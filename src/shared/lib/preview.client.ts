import { fetchJson } from "./api-client";
import type {
  PreviewLinkItem,
  PreviewProductItem,
  PreviewSocialItem,
  PreviewState,
} from "../preview/preview-mappers";

export interface PreviewMetaPayload {
  productsCount?: number;
  previewProducts?: PreviewProductItem[];
  servicesCount?: number;
  newsletterEnabled?: boolean;
  newsletterTitle?: string | null;
  allowRemoveBranding?: boolean;
  allowAiCopilot?: boolean;
}

/** Loads the authenticated creator profile, links, and socials for live phone preview. */
export async function fetchPreviewBundle() {
  const [profileRes, linksRes] = await Promise.all([
    fetchJson<{ profile?: Partial<PreviewState> & { previewMeta?: PreviewMetaPayload } }>("/api/profile"),
    fetchJson<{ links?: PreviewLinkItem[]; socials?: PreviewSocialItem[] }>("/api/links"),
  ]);
  return {
    profileData: profileRes.ok ? profileRes.data : null,
    linksData: linksRes.ok ? linksRes.data : null,
  };
}
