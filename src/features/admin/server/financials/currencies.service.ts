import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { CURRENCY_METADATA_DEFAULTS, currencyDecimals } from "@/shared/lib/money";
import { invalidateSubscriptionPlansCache } from "@/features/subscriptions/server";
import type {
  AdminCurrencyItem,
  UpdateCurrencyInput,
  CreateCurrencyInput,
} from "../../types/admin.types";
import { logFinancialAudit } from "./audit.service";
import { formatCurrency, isUniqueViolation, type CurrencyRecordLike } from "./currencies.mapper";
import {
  CurrencyMutationError,
  validateCreateCurrencyInput,
  validateUpdateCurrencyInput,
} from "./currencies.validation";

export { CurrencyMutationError } from "./currencies.validation";

export async function getAdminCurrencies(): Promise<AdminCurrencyItem[]> {
  const currencies = await prisma.currencyConfig.findMany({
    orderBy: [{ isBaseCurrency: "desc" }, { code: "asc" }],
  });
  return currencies.map(formatCurrency);
}

export async function updateAdminCurrency(
  codeInput: string,
  input: UpdateCurrencyInput,
  adminId: string
): Promise<AdminCurrencyItem> {
  const code = codeInput.trim().toUpperCase();
  const existing = await prisma.currencyConfig.findUnique({ where: { code } });
  if (!existing) {
    throw new CurrencyMutationError(`العملة غير موجودة: ${code}`, 404);
  }

  validateUpdateCurrencyInput(code, existing, input);

  const updateData: Prisma.CurrencyConfigUpdateInput = {};
  if (input.nameAr !== undefined) updateData.nameAr = input.nameAr.trim();
  if (input.nameEn !== undefined) updateData.nameEn = input.nameEn.trim() || null;
  if (input.symbol !== undefined) updateData.symbol = input.symbol.trim();
  if (input.symbolEn !== undefined) updateData.symbolEn = input.symbolEn.trim() || null;
  if (input.decimals !== undefined) updateData.decimals = input.decimals;
  if (input.isRateLocked !== undefined) updateData.isRateLocked = code === "USD" ? true : input.isRateLocked;
  if (input.exchangeRateToUSD !== undefined) {
    updateData.exchangeRateToUSD = code === "USD" ? 1.0 : input.exchangeRateToUSD;
    updateData.fxRateSource = "MANUAL";
    updateData.fxRateUpdatedAt = new Date();
  }
  if (input.isActive !== undefined) updateData.isActive = input.isActive;
  if (input.autoDetectCountries !== undefined) updateData.autoDetectCountries = input.autoDetectCountries;
  if (input.isBaseCurrency) {
    updateData.isBaseCurrency = true;
    updateData.isActive = true;
  }

  const runUpdate = async (tx: typeof prisma): Promise<CurrencyRecordLike> => {
    if (input.isBaseCurrency) {
      await tx.currencyConfig.updateMany({
        where: { code: { not: code } },
        data: { isBaseCurrency: false },
      });
    }
    return tx.currencyConfig.update({ where: { code }, data: updateData });
  };

  try {
    const updated =
      typeof prisma.$transaction === "function"
        ? await prisma.$transaction(async (tx) => runUpdate(tx as unknown as typeof prisma))
        : await runUpdate(prisma);

    await logFinancialAudit(
      adminId,
      input.isBaseCurrency && !existing.isBaseCurrency ? "SET_BASE_CURRENCY" : "UPDATE_CURRENCY",
      "CurrencyConfig",
      code,
      { ...input, previousBase: existing.isBaseCurrency }
    );
    invalidateSubscriptionPlansCache();
    return formatCurrency(updated);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new CurrencyMutationError("تعارض متزامن أثناء تعيين العملة الرسمية؛ أعد المحاولة", 409);
    }
    throw err;
  }
}

export async function createAdminCurrency(
  input: CreateCurrencyInput,
  adminId: string
): Promise<AdminCurrencyItem> {
  const code = input.code.trim().toUpperCase();
  validateCreateCurrencyInput(code, input);

  const existing = await prisma.currencyConfig.findUnique({ where: { code } });
  if (existing) {
    throw new CurrencyMutationError(`العملة ${code} مضافة مسبقاً في النظام`, 409);
  }

  const meta = CURRENCY_METADATA_DEFAULTS[code];
  const resolvedDecimals = currencyDecimals(code, input.decimals);

  const runCreate = async (tx: typeof prisma): Promise<CurrencyRecordLike> => {
    if (input.isBaseCurrency) {
      await tx.currencyConfig.updateMany({
        data: { isBaseCurrency: false },
      });
    }
    return tx.currencyConfig.create({
      data: {
        code,
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn?.trim() || meta?.nameEn || code,
        symbol: input.symbol.trim(),
        symbolEn: input.symbolEn?.trim() || meta?.symbolEn || code,
        decimals: resolvedDecimals,
        exchangeRateToUSD: code === "USD" ? 1.0 : input.exchangeRateToUSD,
        isActive: input.isActive ?? true,
        isBaseCurrency: input.isBaseCurrency ?? false,
        isRateLocked: input.isRateLocked ?? (code === "USD"),
        fxRateSource: code === "USD" ? "SEED" : "MANUAL",
        fxRateUpdatedAt: new Date(),
        autoDetectCountries: input.autoDetectCountries || [],
      },
    });
  };

  try {
    const created =
      typeof prisma.$transaction === "function"
        ? await prisma.$transaction(async (tx) => runCreate(tx as unknown as typeof prisma))
        : await runCreate(prisma);

    await logFinancialAudit(adminId, "CREATE_CURRENCY", "CurrencyConfig", code, input);
    invalidateSubscriptionPlansCache();
    return formatCurrency(created);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new CurrencyMutationError(`تعارض أثناء إنشاء العملة ${code}`, 409);
    }
    throw err;
  }
}
