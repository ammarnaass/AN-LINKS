import { prisma } from "@/shared/db";

export async function findLivePaymentGateway(presentmentCurrency: string, baseCurrency: string) {
  return (
    (await prisma.paymentGateway.findFirst({
      where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: presentmentCurrency } },
      orderBy: { sortOrder: "asc" },
    })) ||
    (presentmentCurrency !== baseCurrency
      ? await prisma.paymentGateway.findFirst({
          where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: baseCurrency } },
          orderBy: { sortOrder: "asc" },
        })
      : null)
  );
}

export type NfcLivePaymentGateway = NonNullable<Awaited<ReturnType<typeof findLivePaymentGateway>>>;
