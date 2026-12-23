import { fetchJson, uploadFormData } from "@/shared/lib/api-client";

export async function patchAppearanceProfile(
  payload: unknown,
  options?: { signal?: AbortSignal; keepalive?: boolean }
) {
  return fetchJson<{ success?: boolean; error?: string }>("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: options?.signal,
    keepalive: options?.keepalive,
  });
}

export async function uploadAppearanceImage(file: File, purpose?: "background" | "avatar") {
  const formData = new FormData();
  formData.append("file", file);
  const query = purpose ? `?purpose=${encodeURIComponent(purpose)}` : "";
  return uploadFormData<{ success?: boolean; url?: string; error?: string }>(
    `/api/upload${query}`,
    formData
  );
}
