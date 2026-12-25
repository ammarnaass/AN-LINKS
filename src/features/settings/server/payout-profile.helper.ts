import { prisma } from "@/shared/db";
import { validateGccIban } from "../validators/settings.validator";
import { computeBalanceWithDb } from "./payout-balance.helper";

export async function getPayoutProfile(userId: string) {
  return prisma.creatorPayoutProfile.findUnique({ where: { userId } });
}

export async function updatePayoutProfile(
  userId: string,
  iban: string,
  beneficiaryName: string
) {
  const validation = validateGccIban(iban);
  if (!validation.valid || !validation.bank || !validation.cleanIban) {
    throw new Error(validation.error || "رقم الآيبان غير صالح");
  }

  if (!beneficiaryName || beneficiaryName.trim().length < 3) {
    throw new Error("اسم المستفيد الثلاثي مطلوب");
  }

  return prisma.creatorPayoutProfile.upsert({
    where: { userId },
    create: {
      userId,
      bankName: validation.bank.nameAr,
      bankCode: validation.bank.code,
      iban: validation.cleanIban,
      beneficiaryName: beneficiaryName.trim(),
      isVerified: true,
    },
    update: {
      bankName: validation.bank.nameAr,
      bankCode: validation.bank.code,
      iban: validation.cleanIban,
      beneficiaryName: beneficiaryName.trim(),
      isVerified: true,
    },
  });
}

export async function getPayoutBalance(userId: string, targetCurrency = "SAR") {
  return computeBalanceWithDb(prisma, userId, undefined, targetCurrency);
}

export async function getPayoutHistory(userId: string) {
  return prisma.payoutRequest.findMany({
    where: { userId },
    orderBy: { requestedAt: "desc" },
    take: 50,
  });
}

/** Check if the user has a local credentials password hash set (for IBAN change step-up). */
export async function userHasPasswordForPayouts(userId: string): Promise<boolean> {
  const userRecord = await prisma.user?.findUnique?.({
    where: { id: userId },
    select: { passwordHash: true },
  });
  return Boolean(userRecord?.passwordHash);
}
