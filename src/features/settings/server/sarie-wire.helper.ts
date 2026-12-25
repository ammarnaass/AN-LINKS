import crypto from "crypto";
import { validateGccIban } from "../validators/settings.validator";
import {
  SarieTransferRequest,
  SarieTransferResponse,
} from "../types/instant-payout.types";

export function isSarieWireEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_SANDBOX_SARIE_WIRE === "true";
}

export function generateSarieTransactionRef(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `IPS-${dateStr}-${randomHex}`;
}

export function generateSarieAckCode(): string {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return `ACK-SARIE-${randomNum}`;
}

export async function executeSarieB2BWire(
  req: SarieTransferRequest
): Promise<SarieTransferResponse> {
  if (!isSarieWireEnabled()) {
    return {
      success: false,
      status: "FAILED",
      ackCode: "ERR-SARIE-DISABLED",
      txRef: "",
      executionTime: new Date().toISOString(),
      error: "التحويل الفوري عبر سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر.",
    };
  }

  const ibanValidation = validateGccIban(req.beneficiaryIban);
  if (!ibanValidation.valid || !ibanValidation.cleanIban) {
    return {
      success: false,
      status: "FAILED",
      ackCode: "ERR-IBAN-INVALID",
      txRef: "",
      executionTime: new Date().toISOString(),
      error: "رقم الآيبان غير صالح لنظام المدفوعات الفورية سريع",
    };
  }

  const txRef = generateSarieTransactionRef();
  const ackCode = generateSarieAckCode();
  const executionTime = new Date().toISOString();
  const masked = req.beneficiaryIban.slice(0, 4) + " **** " + req.beneficiaryIban.slice(-4);

  return {
    success: true,
    status: "SETTLED",
    ackCode,
    txRef,
    executionTime,
    recipientIbanMasked: masked,
  };
}

export function assertInstantPayoutEligible<
  TProfile extends { isVerified: boolean; iban: string | null }
>(payout: {
  status: string;
  currency: string | null;
  user: { payoutProfile: TProfile | null };
}): TProfile {
  if (payout.status === "TRANSFERRED" || payout.status === "REJECTED" || payout.status === "PROCESSING") {
    throw new Error("تمت معالجة أو إغلاق هذا الطلب مسبقاً");
  }
  const payoutCurrency = (payout.currency || "SAR").toUpperCase();
  if (payoutCurrency !== "SAR") {
    throw new Error("نظام التحويل الفوري سريع (SARIE) يدعم الحوالات بالريال السعودي (SAR) فقط");
  }
  const profile = payout.user.payoutProfile;
  if (!profile || !profile.isVerified || !profile.iban || !profile.iban.toUpperCase().startsWith("SA")) {
    throw new Error("حساب المستفيد البنكي غير مكتمل أو لا يحمل آيبان سعودي (SA) صالح لسريع");
  }
  return profile;
}
