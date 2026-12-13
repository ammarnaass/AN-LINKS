import type { Prisma } from "@prisma/client";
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

export async function getPayoutBalance(userId: string) {
  return computeBalanceWithDb(prisma, userId);
}

export async function requestPayout(userId: string, amount: number) {
  if (!Number.isFinite(amount) || amount < 50) {
    throw new Error("الحد الأدنى لطلب السحب هو 50 ريال سعودي");
  }

  const execute = async (db: Prisma.TransactionClient) => {
    if (typeof db?.$executeRawUnsafe === "function") {
      await db.$executeRawUnsafe("SELECT pg_advisory_xact_lock(2002, hashtext($1))", userId);
    }

    const profile = await db.creatorPayoutProfile.findUnique({ where: { userId } });
    if (!profile || !profile.isVerified) {
      throw new Error("يرجى ربط وتأكيد الحساب البنكي والآيبان قبل طلب السحب");
    }

    const balance = await computeBalanceWithDb(db, userId);
    if (amount > balance.availableBalance) {
      throw new Error("الرصيد المتاح غير كافٍ لإتمام عملية السحب");
    }

    const payout = await db.payoutRequest.create({
      data: {
        userId,
        amount: Math.round(amount * 100) / 100,
        currency: "SAR",
        status: "PENDING",
      },
    });

    if (typeof db?.creatorLedgerEntry?.create === "function" && payout?.id) {
      await db.creatorLedgerEntry.create({
        data: {
          userId,
          type: "DEBIT",
          sourceType: "PAYOUT_REQUEST",
          sourceId: payout.id,
          amount: payout.amount,
          currency: "SAR",
          description: `طلب سحب بنكي (${payout.amount} SAR)`,
          idempotencyKey: `payout_req:${payout.id}`,
        },
      });
    }

    return payout;
  };

  if (typeof prisma.$transaction === "function") {
    return await prisma.$transaction(async (tx) => execute(tx));
  }
  return await execute(prisma);
}

export async function getPayoutHistory(userId: string) {
  return prisma.payoutRequest.findMany({
    where: { userId },
    orderBy: { requestedAt: "desc" },
    take: 20,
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
