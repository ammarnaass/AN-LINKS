import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { convertMoney, roundMoney, toleranceForCurrency } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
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

export interface RequestPayoutOptions {
  currency?: string;
  payoutRail?: "MANUAL" | "SARIE_INSTANT";
}

export async function requestPayout(
  userId: string,
  amount: number,
  options?: RequestPayoutOptions
) {
  const requestedCurrency = (options?.currency || "SAR").trim().toUpperCase();
  const payoutRail = options?.payoutRail === "SARIE_INSTANT" ? "SARIE_INSTANT" : "MANUAL";

  if (payoutRail === "SARIE_INSTANT" && requestedCurrency !== "SAR") {
    throw new Error("مسار التحويل الفوري عبر سريع (SARIE) يدعم الريال السعودي (SAR) فقط");
  }

  const catalog = await getActiveCurrencyCatalog();
  if (
    catalog.currencies.length > 0 &&
    !catalog.rateMap[requestedCurrency] &&
    requestedCurrency !== "SAR"
  ) {
    throw new Error(`العملة المطلوبة للسحب غير مفعلة: ${requestedCurrency}`);
  }

  const minFloor =
    requestedCurrency === "SAR"
      ? 50
      : convertMoney({
          amount: 50,
          fromCurrency: "SAR",
          toCurrency: requestedCurrency,
          specs: catalog.rateMap,
          rates: catalog.numericRateMap,
        });

  if (!Number.isFinite(amount) || amount < minFloor) {
    throw new Error(
      requestedCurrency === "SAR"
        ? "الحد الأدنى لطلب السحب هو 50 ريال سعودي"
        : `الحد الأدنى لطلب السحب بعملة ${requestedCurrency} هو ${minFloor} ${requestedCurrency}`
    );
  }

  const cleanAmount = roundMoney(amount, requestedCurrency);

  const execute = async (db: Prisma.TransactionClient) => {
    if (typeof db?.$executeRawUnsafe === "function") {
      await db.$executeRawUnsafe("SELECT pg_advisory_xact_lock(2002, hashtext($1))", userId);
    }

    const profile = await db.creatorPayoutProfile.findUnique({ where: { userId } });
    if (!profile || !profile.isVerified) {
      throw new Error("يرجى ربط وتأكيد الحساب البنكي والآيبان قبل طلب السحب");
    }

    if (payoutRail === "SARIE_INSTANT" && !profile.iban.toUpperCase().startsWith("SA")) {
      throw new Error("مسار التحويل الفوري عبر سريع (SARIE) يتطلب آيبان سعودياً (SA)");
    }

    const balance = await computeBalanceWithDb(db, userId, undefined, requestedCurrency);
    if (cleanAmount > balance.availableBalance + toleranceForCurrency(requestedCurrency)) {
      throw new Error("الرصيد المتاح غير كافٍ لإتمام عملية السحب");
    }

    const baseAmount = convertWithCatalog(cleanAmount, requestedCurrency, catalog.baseCurrency, catalog);
    const fxRateApplied = catalog.numericRateMap[requestedCurrency] || 1.0;

    const payout = await db.payoutRequest.create({
      data: {
        userId,
        amount: cleanAmount,
        currency: requestedCurrency,
        payoutRail,
        status: "PENDING",
        presentmentCurrency: requestedCurrency,
        presentmentAmount: cleanAmount,
        settlementCurrency: requestedCurrency,
        settlementAmount: cleanAmount,
        baseCurrency: catalog.baseCurrency,
        baseAmount,
        fxRateApplied,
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
          currency: requestedCurrency,
          settlementCurrency: requestedCurrency,
          settlementAmount: payout.amount,
          baseCurrency: catalog.baseCurrency,
          baseAmount,
          fxRateApplied,
          description: `طلب سحب بنكي (${payout.amount} ${requestedCurrency})`,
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
