import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { findActiveCreatorIdForInquiry, upsertAudienceCustomer } from "@/features/crm/server";
import { enqueueWebhookEvent } from "@/features/webhooks/server";

type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SponsorInquiryOutcome {
  status: number;
  payload: unknown;
}

/** Validate a public sponsor inquiry, upsert the CRM lead, and enqueue a lead webhook. */
export async function submitSponsorInquiry(params: {
  username: string;
  body: Record<string, unknown>;
  t: PublicApiCopy;
}): Promise<SponsorInquiryOutcome> {
  const { username, body, t } = params;
  const brandName = typeof body.brandName === "string" ? body.brandName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const budget = typeof body.budget === "string" ? body.budget.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!brandName || !email || !EMAIL_REGEX.test(email) || message.length < 5) {
    return { status: 400, payload: { success: false, error: t.sponsorFieldsReq } };
  }

  const creatorId = await findActiveCreatorIdForInquiry(username);
  if (!creatorId) {
    return { status: 404, payload: { success: false, error: t.accountUnavailable } };
  }

  await upsertAudienceCustomer({
    creatorId,
    email,
    name: brandName,
    tag: "راعي-تجاري",
  });

  void enqueueWebhookEvent({
    creatorId,
    event: "lead.collected",
    payload: {
      source: "media_kit_sponsor",
      brandName,
      email,
      budget,
      message,
    },
  }).catch(() => {});

  return { status: 200, payload: { success: true, message: t.sponsorSentOk } };
}
