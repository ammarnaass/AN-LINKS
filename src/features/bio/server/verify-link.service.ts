import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import {
  createSignedLinkUnlockToken,
  findPublicLinkForPinVerification,
} from "@/features/links/server";
import { isLinkWithinSchedule } from "../utils/link-schedule";

type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

export interface VerifyLinkPinOutcome {
  status: number;
  payload: unknown;
}

/** Verify a public link's publish state and optional PIN, issuing a signed unlock redirect when needed. */
export async function verifyPublicLinkPin(params: {
  linkId: string;
  pin: string;
  t: PublicApiCopy;
}): Promise<VerifyLinkPinOutcome> {
  const { linkId, pin, t } = params;
  const link = await findPublicLinkForPinVerification(linkId);

  if (
    !link ||
    !link.isActive ||
    link.isArchived ||
    link.user?.isSuspended ||
    link.user?.isDeleted ||
    link.user?.profile?.isPublished === false ||
    !isLinkWithinSchedule(link)
  ) {
    return { status: 404, payload: { success: false, error: t.linkUnavailable } };
  }

  if (link.pinCode && link.pinCode !== pin) {
    return { status: 403, payload: { success: false, error: t.pinInvalid } };
  }

  return {
    status: 200,
    payload: {
      success: true,
      redirectUrl: link.pinCode
        ? `/go/${link.id}?unlock=${encodeURIComponent(createSignedLinkUnlockToken(link.id))}`
        : `/go/${link.id}`,
    },
  };
}
