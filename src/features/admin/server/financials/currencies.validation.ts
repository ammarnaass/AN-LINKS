import type { CreateCurrencyInput, UpdateCurrencyInput } from "../../types/admin.types";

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

export function validateUpdateCurrencyInput(
  code: string,
  existing: { isBaseCurrency: boolean; isActive: boolean },
  input: UpdateCurrencyInput
): void {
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
}

export function validateCreateCurrencyInput(code: string, input: CreateCurrencyInput): void {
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
}
