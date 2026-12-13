import { prisma } from "@/shared/db";
import { createLivePspCheckoutSession } from "./psp-adapters.service";
import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export interface PaidBookingGatewayResolution {
  ok: boolean;
  status?: number;
  error?: string;
  isSandbox: boolean;
  liveCheckoutUrl?: string;
  gatewayFeePercentage: number;
  gatewayFeeFixed: number;
  paymentId: string;
}

/** Validates gateway currency support and creates a live PSP session for paid consultations. */
export async function resolvePaidBookingGatewayCheckout(params: {
  gatewayCode?: string;
  serviceId: string;
  serviceTitle: string;
  servicePrice: number;
  serviceCurrency: string;
  creatorId: string;
  cleanUsername: string;
  clientEmail: string;
  clientName: string;
  clientReferenceId: string;
  reqOrigin: string;
  t: ReturnType<typeof getPublicApiCopy>;
}): Promise<PaidBookingGatewayResolution> {
  const {
    gatewayCode,
    serviceId,
    serviceTitle,
    servicePrice,
    serviceCurrency,
    creatorId,
    cleanUsername,
    clientEmail,
    clientName,
    clientReferenceId,
    reqOrigin,
    t,
  } = params;

  const gwCode = typeof gatewayCode === "string" ? gatewayCode.trim() : "";
  const gateway = await prisma.paymentGateway.findFirst({
    where: { code: gwCode, isEnabled: true, supportedCurrencies: { has: serviceCurrency } },
  });
  if (!gateway) {
    return { ok: false, status: 400, error: t.gatewayCurrencyReq, isSandbox: false, gatewayFeePercentage: 0, gatewayFeeFixed: 0, paymentId: clientReferenceId };
  }

  const gatewayFeePercentage = gateway.feePercentage || 0;
  const gatewayFeeFixed = gateway.feeFixed || 0;
  if (!gateway.isTestMode) {
    const baseUrl = (process.env.NEXTAUTH_URL || reqOrigin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: gateway.code,
      referenceId: clientReferenceId,
      amount: servicePrice,
      currency: serviceCurrency,
      title: serviceTitle,
      buyerEmail: clientEmail.trim().toLowerCase(),
      buyerName: clientName.trim(),
      successUrl: `${baseUrl}/${encodeURIComponent(cleanUsername)}?booking_paid=${encodeURIComponent(clientReferenceId)}`,
      cancelUrl: `${baseUrl}/${encodeURIComponent(cleanUsername)}?booking_cancelled=1`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(gateway.code)}`,
      metadata: { serviceId, creatorId, referenceId: clientReferenceId },
      publishableKey: gateway.publishableKey,
      secretKeyEncrypted: gateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      return {
        ok: false,
        status: 402,
        error: psp.error || t.livePspAuthReq,
        isSandbox: false,
        gatewayFeePercentage,
        gatewayFeeFixed,
        paymentId: clientReferenceId,
      };
    }
    return {
      ok: true,
      isSandbox: false,
      liveCheckoutUrl: psp.checkoutUrl,
      gatewayFeePercentage,
      gatewayFeeFixed,
      paymentId: psp.providerTxId || clientReferenceId,
    };
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
    return {
      ok: false,
      status: 402,
      error: t.sandboxBookingDisabled,
      isSandbox: false,
      gatewayFeePercentage,
      gatewayFeeFixed,
      paymentId: clientReferenceId,
    };
  }

  return {
    ok: true,
    isSandbox: true,
    gatewayFeePercentage,
    gatewayFeeFixed,
    paymentId: clientReferenceId,
  };
}

/** Look up configured payment gateway by unique code for PSP webhook validation & decryption. */
export async function findPaymentGatewayByCode(gatewayCode: string) {
  return prisma.paymentGateway.findUnique({ where: { code: gatewayCode } });
}
