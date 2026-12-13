/**
 * Currency minor-unit helpers.
 *
 * Monetary amounts must be converted to the gateway's smallest unit using the
 * ISO 4217 exponent for the currency (2 by default, 3 for KWD/BHD/OMR/…, 0 for
 * JPY/KRW/…). Never assume `amount * 100`.
 *
 * Parsing is done on the decimal string with BigInt so no binary floating point
 * error is introduced before rounding. Rounding is HALF_UP away from zero.
 */

export type CurrencyExponent = 0 | 2 | 3;

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "PYG",
  "RWF",
  "UGX",
  "UYI",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

const THREE_DECIMAL_CURRENCIES = new Set([
  "BHD",
  "IQD",
  "JOD",
  "KWD",
  "LYD",
  "OMR",
  "TND",
]);

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;
const MAX_DIGITS = 32;
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const TEN = BigInt(10);

export function normalizeCurrencyCode(code: string): string {
  const normalized = String(code ?? "").trim().toUpperCase();
  if (!CURRENCY_CODE_PATTERN.test(normalized)) {
    throw new Error(`INVALID_CURRENCY_CODE:${code}`);
  }
  return normalized;
}

/** Returns the ISO 4217 number of decimal places for a currency code. */
export function currencyDecimals(code: string, override?: number | null): CurrencyExponent {
  const normalized = normalizeCurrencyCode(code);
  if (override !== null && override !== undefined) {
    if (!Number.isInteger(override) || override < 0 || override > 3) {
      throw new Error(`INVALID_CURRENCY_DECIMALS:${normalized}:${override}`);
    }
    return override as CurrencyExponent;
  }
  if (ZERO_DECIMAL_CURRENCIES.has(normalized)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(normalized)) return 3;
  return 2;
}

interface ParsedAmount {
  negative: boolean;
  digits: string;
  scale: number;
}

function parseAmount(value: number | string): ParsedAmount {
  let raw: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("INVALID_AMOUNT:not_finite");
    }
    raw = String(value);
    if (raw.includes("e") || raw.includes("E")) {
      // Expand exponential notation without losing the decimal digits.
      raw = value.toFixed(20).replace(/0+$/, "").replace(/\.$/, "");
    }
  } else if (typeof value === "string") {
    raw = value.trim();
  } else {
    throw new Error("INVALID_AMOUNT:type");
  }

  const match = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(raw);
  if (!match) {
    throw new Error(`INVALID_AMOUNT:${raw}`);
  }
  const [, sign, intPart = "", fracPart = ""] = match;
  if (!intPart && !fracPart) {
    throw new Error(`INVALID_AMOUNT:${raw}`);
  }
  let digits = `${intPart}${fracPart}`.replace(/^0+(?=\d)/, "");
  if (digits.length > MAX_DIGITS) {
    throw new Error("INVALID_AMOUNT:too_large");
  }
  if (!digits) digits = "0";
  return { negative: sign === "-", digits, scale: fracPart.length };
}

/** Converts a major-unit amount to the currency's smallest unit (integer). */
export function toMinorUnits(
  amount: number | string,
  code: string,
  decimalsOverride?: number | null
): number {
  const exponent = currencyDecimals(code, decimalsOverride);
  const parsed = parseAmount(amount);
  const magnitude = BigInt(parsed.digits);
  const shift = parsed.scale - exponent;

  let minor: bigint;
  if (shift <= 0) {
    minor = magnitude * TEN ** BigInt(-shift);
  } else {
    const divisor = TEN ** BigInt(shift);
    const quotient = magnitude / divisor;
    const remainder = magnitude % divisor;
    minor = remainder * BigInt(2) >= divisor ? quotient + BigInt(1) : quotient;
  }

  if (parsed.negative) minor = -minor;
  if (minor > MAX_SAFE || minor < -MAX_SAFE) {
    throw new Error("AMOUNT_OUT_OF_RANGE");
  }
  return Number(minor);
}

/** Converts a smallest-unit integer back to a fixed-precision major-unit string. */
export function fromMinorUnits(
  minor: number,
  code: string,
  decimalsOverride?: number | null
): string {
  if (!Number.isInteger(minor)) {
    throw new Error("INVALID_MINOR_UNITS:not_integer");
  }
  const exponent = currencyDecimals(code, decimalsOverride);
  const negative = minor < 0;
  const digits = String(Math.abs(minor)).padStart(exponent + 1, "0");
  const integerPart = digits.slice(0, digits.length - exponent) || "0";
  const fractionPart = exponent > 0 ? digits.slice(-exponent) : "";
  const body = fractionPart ? `${integerPart}.${fractionPart}` : integerPart;
  return negative ? `-${body}` : body;
}

/**
 * Converts a major-unit amount to a rounded major-unit number with the exact
 * currency precision (for PSPs that expect a JSON number rather than minor units).
 */
export function toMajorUnits(
  amount: number | string,
  code: string,
  decimalsOverride?: number | null
): number {
  return Number(
    fromMinorUnits(toMinorUnits(amount, code, decimalsOverride), code, decimalsOverride)
  );
}
