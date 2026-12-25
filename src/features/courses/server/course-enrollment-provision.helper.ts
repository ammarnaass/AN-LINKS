import crypto from "node:crypto";
import { prisma } from "@/shared/db";

export function hashEnrollmentToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export async function provisionCourseEnrollment(params: {
  productId: string;
  buyerEmail: string;
  orderId?: string;
  productType?: string;
}) {
  const email = params.buyerEmail.trim().toLowerCase();
  const rawToken = crypto.randomBytes(24).toString("hex");
  const accessTokenHash = hashEnrollmentToken(rawToken);
  const existing = await prisma.courseEnrollment.findUnique?.({
    where: { productId_buyerEmail: { productId: params.productId, buyerEmail: email } },
    select: { expiresAt: true },
  });
  let expiresAt: Date | null = null;
  if (params.productType === "MEMBERSHIP") {
    const baseMs =
      existing?.expiresAt && existing.expiresAt.getTime() > Date.now()
        ? existing.expiresAt.getTime()
        : Date.now();
    expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000);
  }

  const enrollment = await prisma.courseEnrollment.upsert({
    where: {
      productId_buyerEmail: {
        productId: params.productId,
        buyerEmail: email,
      },
    },
    create: {
      productId: params.productId,
      buyerEmail: email,
      orderId: params.orderId || null,
      accessTokenHash,
      status: "ACTIVE",
      expiresAt,
    },
    update: {
      orderId: params.orderId || undefined,
      accessTokenHash,
      status: "ACTIVE",
      expiresAt,
      renewalReminderSentAt: null,
    },
  });

  return {
    enrollment,
    rawToken,
    portalUrl: `/learn/${encodeURIComponent(params.productId)}?token=${encodeURIComponent(rawToken)}`,
  };
}
