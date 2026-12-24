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

export class CurrencyMutationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "CurrencyMutationError";
    this.status = status;
  }
}

const VALID_ISO_PATTERN = /^[A-Z]{3}$/;
const VALID_DECIMALS = new Set([0, 2, 3]);

interface CurrencyRecordLike {
  code: string;
  nameAr: string;
  nameEn?: string | null;
  symbol: string;
  symbolEn?: string | null;
  decimals?: number | null;
  exchangeRateToUSD: number;
  isBaseCurrency: boolean;
  isActive: boolean;
  isRateLocked?: boolean | null;
  fxRateSource?: string | null;
  fxRateUpdatedAt?: Date | null;
  autoDetectCountries: string[];
  updatedAt: Date;
}

function formatCurrency(c: CurrencyRecordLike): AdminCurrencyItem {
  const code = c.code.toUpperCase();
  const meta = CURRENCY_METADATA_DEFAULTS[code];
  return {
    code,
    nameAr: c.nameAr,
    nameEn: c.nameEn ?? meta?.nameEn ?? null,
    symbol: c.symbol,
    symbolEn: c.symbolEn ?? meta?.symbolEn ?? null,
    decimals: currencyDecimals(code, c.decimals),
    exchangeRateToUSD: c.exchangeRateToUSD,
    isBaseCurrency: c.isBaseCurrency,
    isActive: c.isActive,
    isRateLocked: Boolean(c.isRateLocked),
    fxRateSource: c.fxRateSource || "SEED",
    fxRateUpdatedAt: c.fxRateUpdatedAt instanceof Date ? c.fxRateUpdatedAt.toISOString() : null,
    autoDetectCountries: c.autoDetectCountries,
    updatedAt: c.updatedAt.toISOString(),
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  ) || Boolean(err && typeof err === "object" && (err as { code?: string }).code === "P2002");
}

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

  if (code === "USD" && input.exchangeRateToUSD !== undefined && Math.abs(input.exchangeRateToUSD - 1.0) > 1e-6) {
    throw new CurrencyMutationError("سعر الدولار الأمريكي (USD) ثابت دائماً عند 1.0 بصفته عملة الارتكاز الداخلية", 400);
  }
  if (input.exchangeRateToUSD !== undefined && (!(Number(input.exchangeRateToUSD) > 0) || !Number.isFinite(input.exchangeRateToUSD))) {
    throw new CurrencyMutationError("سعر الصرف مقابل الدولار يجب أن يكون أكبر من الصفر", 400);
  }
  if (input.decimals !== undefined && !VALID_DECIMALS.has(input.decimals)) {
    throw new CurrencyMutationError("عدد المنازل العشرية ISO يجب أن يكون 0 أو 2 أو 3", 400);
  }

  const nextActive = input.isActive !== undefined ? input.isActive : existing.isActive;
  if (input.isBaseCurrency === true && nextActive === false) {
    throw new CurrencyMutationError("لا يمكن تعيين عملة معطّلة كعملة رسمية للمنصة", 400);
  }
  if (existing.isBaseCurrency && input.isActive === false && input.isBaseCurrency !== false) {
    throw new CurrencyMutationError("لا يمكن تعطيل العملة الرسمية قبل اختيار عملة رسمية بديلة", 400);
  }
  if (existing.isBaseCurrency && input.isBaseCurrency === false) {
    throw new CurrencyMutationError("لتغيير العملة الرسمية، قم بتفعيل العملة البديلة كعملة رسمية مباشرة", 400);
  }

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
  if (!VALID_ISO_PATTERN.test(code)) {
    throw new CurrencyMutationError("رمز العملة يجب أن يتكون من 3 أحرف لاتينية وفق معيار ISO-4217", 400);
  }
  if (input.decimals !== undefined && !VALID_DECIMALS.has(input.decimals)) {
    throw new CurrencyMutationError("عدد المنازل العشرية ISO يجب أن يكون 0 أو 2 أو 3", 400);
  }
  if (!(Number(input.exchangeRateToUSD) > 0) || !Number.isFinite(input.exchangeRateToUSD)) {
    throw new CurrencyMutationError("سعر الصرف مقابل الدولار يجب أن يكون أكبر من الصفر", 400);
  }
  if (input.isBaseCurrency && input.isActive === false) {
    throw new CurrencyMutationError("لا يمكن تعيين عملة معطّلة كعملة رسمية للمنصة", 400);
  }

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
