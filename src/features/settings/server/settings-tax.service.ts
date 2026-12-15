import { prisma } from "@/shared/db";

/** Read creator VAT registration number. */
export async function getCreatorTaxVat(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { vatNumber: true } });
  return profile?.vatNumber || "";
}

/** Save or clear creator VAT registration number. */
export async function updateCreatorTaxVat(userId: string, userName: string | null | undefined, vatNumber: string | null) {
  const updated = await prisma.profile.upsert({
    where: { userId },
    create: { userId, displayName: userName || "Creator", vatNumber },
    update: { vatNumber },
    select: { vatNumber: true },
  });
  return updated.vatNumber || "";
}
