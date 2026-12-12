import { fetchJson, postJson } from "@/shared/lib/api-client";

export interface DripStepPayload {
  delayDays: number;
  subject: string;
  body: string;
}

export interface DripStepDto {
  id: string;
  delayDays: number;
  subject: string;
  body: string;
}

export function fetchNewsletterDripSteps() {
  return fetchJson<{ success?: boolean; steps?: DripStepDto[]; error?: string }>(
    "/api/settings/newsletter/drip"
  );
}

export function createNewsletterDripStep(payload: DripStepPayload) {
  return postJson<{ success?: boolean; step?: DripStepDto; error?: string }>(
    "/api/settings/newsletter/drip",
    payload
  );
}

export function deleteNewsletterDripStep(id: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/settings/newsletter/drip?id=${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
