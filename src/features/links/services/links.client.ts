import { LinkData, SocialItem, CreateLinkInput, UpdateLinkInput, BatchReorderInput } from "../types/links.types";
import { resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { getClientFallbackCopy } from "@/shared/i18n/utils/settings-validation-i18n";

async function parseApiError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  return typeof data?.error === "string" && data.error.trim() ? data.error : fallback;
}

export async function fetchUserLinks(): Promise<{ links: LinkData[]; socials: SocialItem[] }> {
  const res = await fetch("/api/links");
  if (!res.ok) throw new Error(await parseApiError(res, getClientFallbackCopy(resolveLocaleArg()).fetchLinks));
  const data = await res.json();
  return { links: data.links || [], socials: data.socials || [] };
}

export async function createLinkClient(input: CreateLinkInput): Promise<LinkData> {
  const res = await fetch("/api/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res, getClientFallbackCopy(resolveLocaleArg()).createLink));
  const data = await res.json();
  return data.link;
}

export async function updateLinkClient(id: string, input: UpdateLinkInput): Promise<LinkData> {
  const res = await fetch(`/api/links/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res, getClientFallbackCopy(resolveLocaleArg()).updateLink));
  const data = await res.json();
  return data.link;
}

export async function deleteLinkClient(id: string): Promise<void> {
  const res = await fetch(`/api/links/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await parseApiError(res, getClientFallbackCopy(resolveLocaleArg()).deleteLink));
}

export async function batchReorderLinksClient(payload: BatchReorderInput): Promise<{ socials?: SocialItem[] }> {
  const res = await fetch("/api/links", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseApiError(res, getClientFallbackCopy(resolveLocaleArg()).reorderLinks));
  return res.json().catch(() => ({}));
}

