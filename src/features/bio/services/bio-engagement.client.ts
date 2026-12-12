import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { BioAgentActionCard, BioAgentMessage } from "@/features/ai";

export interface BioReviewDto {
  id: string;
  buyerName: string;
  rating: number;
  comment: string;
  isVerified: boolean;
  createdAt: string;
}

export function sendBioAiAgentMessage(
  username: string,
  message: string,
  history: BioAgentMessage[]
) {
  return postJson<{ success?: boolean; reply?: string; actions?: BioAgentActionCard[] }>(
    `/api/bio/${encodeURIComponent(username)}/ai-agent`,
    { message, history }
  );
}

export function subscribeBioCreatorNewsletter(username: string, email: string) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/bio/${encodeURIComponent(username)}/subscribe`,
    { email }
  );
}

export function submitSponsorMediaKitInquiry(
  username: string,
  payload: { brandName: string; email: string; budget: string; message: string }
) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    `/api/bio/${encodeURIComponent(username)}/sponsor-inquiry`,
    payload
  );
}

export function fetchBioProductReviews(username: string, productId: string) {
  return fetchJson<{
    success?: boolean;
    reviews?: BioReviewDto[];
    averageRating?: number;
  }>(`/api/bio/${encodeURIComponent(username)}/reviews?productId=${encodeURIComponent(productId)}`);
}

export function submitBioProductReview(username: string, payload: Record<string, unknown>) {
  return postJson<{ success?: boolean; review?: BioReviewDto; error?: string }>(
    `/api/bio/${encodeURIComponent(username)}/reviews`,
    payload
  );
}

export function submitProfileReport(payload: {
  username: string;
  reason: string;
  details: string;
}) {
  return postJson<{ success?: boolean; message?: string; error?: string }>("/api/reports", payload);
}
