import crypto from "crypto";

export interface PayoutAccountDetails {
  iban?: string | null;
  beneficiaryName?: string | null;
  bankName?: string | null;
}

export interface PayoutCandidate {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  payoutRail?: string | null;
}

export interface PayoutProcessResult {
  success: boolean;
  status: "TRANSFERRED" | "APPROVED" | "FAILED";
  externalPayoutRef?: string;
  sarieAckCode?: string;
  sarieExecutionTime?: Date;
  error?: string;
}

/**
 * Validates Saudi IBAN formatting (24 alphanumeric chars starting with SA).
 */
export function validateSaudiIban(rawIban?: string | null): boolean {
  if (!rawIban) return false;
  const clean = rawIban.replace(/\s+/g, "").toUpperCase();
  return /^SA\d{2}[A-Z0-9]{20}$/.test(clean);
}

/**
 * Executes or simulates an automated bank payout via SARIE Instant Rail or Open Banking.
 */
export async function processAutomatedPayout(
  payout: PayoutCandidate,
  accountDetails: PayoutAccountDetails
): Promise<PayoutProcessResult> {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SANDBOX_SARIE_WIRE !== "true") {
    return {
      success: false,
      status: "FAILED",
      error: "التحويل الآلي عبر بوابة سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر؛ استخدم الاعتماد اليدوي.",
    };
  }

  const { iban } = accountDetails;

  if (payout.amount <= 0) {
    return {
      success: false,
      status: "FAILED",
      error: "المبلغ المطلوب غير صالح للتحويل",
    };
  }

  // Validate IBAN when targeting Saudi Riyals (SAR)
  if (payout.currency === "SAR" && iban && !validateSaudiIban(iban)) {
    return {
      success: false,
      status: "FAILED",
      error: "رقم الآيبان (IBAN) غير صالح للنظام المصرفي السعودي",
    };
  }

  const executionTime = new Date();

  // When SARIE_INSTANT rail is selected (non-production or explicit sandbox wire flag)
  if (payout.payoutRail === "SARIE_INSTANT") {
    const txSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const externalPayoutRef = `SARIE-TX-${Date.now()}-${txSuffix}`;

    return {
      success: true,
      status: "TRANSFERRED",
      externalPayoutRef,
      sarieAckCode: "ACK-SARIE-INSTANT-OK",
      sarieExecutionTime: executionTime,
    };
  }

  // Non-SARIE rails in non-production require manual approval without fabricating a SARIE wire ref
  return {
    success: true,
    status: "APPROVED",
    sarieExecutionTime: executionTime,
  };
}
