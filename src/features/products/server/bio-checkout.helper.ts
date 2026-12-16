import crypto from "crypto";
import { prisma } from "@/shared/db";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import { persistBioCheckoutOrderTx } from "./bio-checkout-persist.helper";
import type { ParsedBioCheckoutInput } from "../types/bio-checkout.types";
export { persistBioCheckoutOrderTx };
export type { ParsedBioCheckoutInput };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Parses and validates raw JSON body fields for bio store digital product checkout. */
export function parseBioCheckoutInput(body: Record<string, unknown>): ParsedBioCheckoutInput | null {
  const productId = typeof body.productId === "string" ? body.productId.trim() : "";
  const buyerEmail = typeof body.buyerEmail === "string" ? body.buyerEmail.trim().toLowerCase() : "";
  if (!productId || !buyerEmail || !EMAIL_REGEX.test(buyerEmail)) return null;

  return {
    productId,
    buyerEmail,
    buyerPhone: typeof body.buyerPhone === "string" && body.buyerPhone.trim() ? body.buyerPhone.trim() : null,
    utmSource: typeof body.utmSource === "string" && body.utmSource.trim() ? body.utmSource.trim() : null,
    utmMedium: typeof body.utmMedium === "string" && body.utmMedium.trim() ? body.utmMedium.trim() : null,
    utmCampaign: typeof body.utmCampaign === "string" && body.utmCampaign.trim() ? body.utmCampaign.trim() : null,
    gatewayCodeInput: typeof body.gatewayCode === "string" ? body.gatewayCode.trim() : "",
    couponCode: typeof body.couponCode === "string" ? body.couponCode : "",
    includeOrderBump: Boolean(body.includeOrderBump),
    displayCurrency: typeof body.displayCurrency === "string" && body.displayCurrency.trim() ? body.displayCurrency.trim().toUpperCase() : null,
  };
}

export type BioGatewayResolution =
  | {
      ok: true;
      resolvedGatewayCode: string;
      isSandboxOrder: boolean;
      gatewayFeePercentage: number;
      gatewayFeeFixed: number;
      gatewayFeeFixedCurrency: string;
      liveCheckoutUrl?: string;
      clientReferenceId: string;
      gatewayTxId: string;
    }
  | { ok: false; status: number; error: string };

/** Resolves the payment gateway and initiates a live PSP session when payable amount > 0. */
export async function resolveBioGatewayAndSession(params: {
  totalPayableAmount: number;
  gatewayCodeInput: string;
  currency: string;
  username: string;
  origin: string;
  productId: string;
  productTitle: string;
  creatorId: string;
  buyerEmail: string;
  bumpProduct: { id: string; title: string } | null;
}): Promise<BioGatewayResolution> {
  const clientReferenceId = `ord_${crypto.randomUUID()}`;
  if (params.totalPayableAmount <= 0) {
    return { ok: true, resolvedGatewayCode: "free", isSandboxOrder: false, gatewayFeePercentage: 0, gatewayFeeFixed: 0, gatewayFeeFixedCurrency: params.currency, clientReferenceId, gatewayTxId: clientReferenceId };
  }
  const gateway = await prisma.paymentGateway.findFirst({
    where: { ...(params.gatewayCodeInput ? { code: params.gatewayCodeInput } : {}), isEnabled: true, supportedCurrencies: { has: params.currency } },
    orderBy: { sortOrder: "asc" },
  });
  if (!gateway) return { ok: false, status: 400, error: "لا توجد بوابة دفع مفعلة لهذه العملة حالياً" };

  if (!gateway.isTestMode) {
    const baseUrl = (process.env.NEXTAUTH_URL || params.origin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: gateway.code,
      referenceId: clientReferenceId,
      amount: params.totalPayableAmount,
      currency: params.currency,
      title: params.bumpProduct ? `${params.productTitle} + ${params.bumpProduct.title}` : params.productTitle,
      buyerEmail: params.buyerEmail,
      successUrl: `${baseUrl}/${encodeURIComponent(params.username)}?payment=success&ref=${encodeURIComponent(clientReferenceId)}`,
      cancelUrl: `${baseUrl}/${encodeURIComponent(params.username)}?payment=cancelled`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(gateway.code)}`,
      metadata: {
        productId: params.productId,
        bumpProductId: params.bumpProduct?.id || "",
        creatorId: params.creatorId,
        referenceId: clientReferenceId,
      },
      publishableKey: gateway.publishableKey,
      secretKeyEncrypted: gateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      return {
        ok: false,
        status: 402,
        error: psp.error || "تتطلب بوابات الدفع الحية إتمام المصادقة عبر مزود الدفع الخارجي",
      };
    }
    return {
      ok: true,
      resolvedGatewayCode: gateway.code,
      isSandboxOrder: false,
      gatewayFeePercentage: gateway.feePercentage || 0,
      gatewayFeeFixed: gateway.feeFixed || 0,
      gatewayFeeFixedCurrency: (gateway as { feeFixedCurrency?: string }).feeFixedCurrency || "SAR",
      liveCheckoutUrl: psp.checkoutUrl,
      clientReferenceId,
      gatewayTxId: psp.providerTxId || clientReferenceId,
    };
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
    return { ok: false, status: 402, error: "بوابات الدفع الاختبارية غير مسموح بها في بيئة الإنتاج" };
  }

  return {
    ok: true,
    resolvedGatewayCode: gateway.code,
    isSandboxOrder: true,
    gatewayFeePercentage: gateway.feePercentage || 0,
    gatewayFeeFixed: gateway.feeFixed || 0,
    gatewayFeeFixedCurrency: (gateway as { feeFixedCurrency?: string }).feeFixedCurrency || "SAR",
    clientReferenceId,
    gatewayTxId: clientReferenceId,
  };
}
