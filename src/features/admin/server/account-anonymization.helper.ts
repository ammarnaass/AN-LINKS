import type { Prisma } from "@prisma/client";

/**
 * Anonymizes PII and revokes active access channels for a deleted account while retaining
 * all immutable financial records (`FinancialInvoice`, `CreatorLedgerEntry`, `DigitalOrder`,
 * historical `AppointmentBooking`, `PayoutRequest`, `NfcCardOrder`, and `FinancialAuditLog`).
 */
export async function anonymizeDeletedAccountTx(
  tx: Prisma.TransactionClient,
  targetUserId: string,
  originalEmail: string,
  currentAdminId: string
): Promise<void> {
  const safeIdSuffix = targetUserId.replace(/[^a-zA-Z0-9_-]/g, "").slice(-16) || "anon";
  const anonymizedEmail = `deleted_${targetUserId}@anonymized.anlinks.invalid`;
  const anonymizedUsername = `deleted_${safeIdSuffix}`;

  await tx.user.update({
    where: { id: targetUserId },
    data: {
      email: anonymizedEmail,
      username: anonymizedUsername,
      passwordHash: null,
      emailVerified: null,
      isSuspended: true,
      isDeleted: true,
      deletedAt: new Date(),
      newsletterOptOut: true,
    },
  });

  await tx.profile?.updateMany?.({
    where: { userId: targetUserId },
    data: {
      displayName: "Deleted Account",
      bio: null,
      avatarUrl: null,
      avatarBorderColor: null,
      customDomain: null,
      domainVerified: false,
      isPublished: false,
      seoIndexing: false,
      phone: null,
      location: null,
    },
  });

  await tx.userSession?.updateMany?.({ where: { userId: targetUserId }, data: { isActive: false } });
  await tx.userSubscription?.updateMany?.({
    where: { userId: targetUserId, status: { in: ["ACTIVE", "TRIAL", "PAST_DUE"] } },
    data: { status: "CANCELED", cancelAtPeriodEnd: false },
  });
  await (tx as unknown as {
    adminSubscriptionGrant?: { updateMany?: (args: unknown) => Promise<unknown> };
  }).adminSubscriptionGrant?.updateMany?.({
    where: { userId: targetUserId, status: "ACTIVE" },
    data: {
      status: "REVOKED",
      revokedByAdminId: currentAdminId,
      revokedAt: new Date(),
      revokeReason: "ACCOUNT_DELETED",
    },
  });
  await tx.userTwoFactorAuth?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.link?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.socialLink?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.creatorWebhookEndpoint?.deleteMany?.({ where: { creatorId: targetUserId } });
  await tx.creatorCalendarIntegration?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.socialAutoDmRule?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.webPushSubscription?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.creatorPayoutProfile?.deleteMany?.({ where: { userId: targetUserId } });
  await tx.passwordResetToken?.deleteMany?.({ where: { email: originalEmail.toLowerCase() } });
  await tx.emailVerificationToken?.deleteMany?.({ where: { email: originalEmail.toLowerCase() } });
  await tx.digitalProduct?.updateMany?.({ where: { creatorId: targetUserId }, data: { isActive: false } });
  await tx.consultationService?.updateMany?.({ where: { creatorId: targetUserId }, data: { isActive: false } });
  await tx.appointmentBooking?.updateMany?.({
    where: { creatorId: targetUserId, status: { in: ["PENDING_PAYMENT", "CONFIRMED"] } },
    data: { status: "CANCELLED", cancelReason: "ACCOUNT_DELETED" },
  });
  await tx.nfcCard?.updateMany?.({
    where: { userId: targetUserId },
    data: {
      isEnabled: false,
      vcardPhone: null,
      vcardEmail: null,
      vcardCompany: null,
      customTargetUrl: null,
    },
  });

  if (typeof tx.financialAuditLog?.create === "function") {
    await tx.financialAuditLog.create({
      data: {
        adminId: currentAdminId,
        action: "ACCOUNT_ANONYMIZED",
        entity: "User",
        entityId: targetUserId,
        details: { anonymizedUsername },
      },
    });
  }
}
