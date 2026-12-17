import type { PublicGatewayOption } from "./pricing-calculator";

export const SUBSCRIPTION_GATEWAY_IDS = [
  { id: "mada", nameKey: "mada", badgeKey: "madaBadge", icon: "💳", defaultCurrencies: ["SAR"] },
  { id: "apple_pay", nameKey: "apple_pay", badgeKey: "apple_payBadge", icon: "🍏", defaultCurrencies: ["SAR", "AED", "USD", "KWD"] },
  { id: "stc_pay", nameKey: "stc_pay", icon: "📱", defaultCurrencies: ["SAR"] },
  { id: "stripe", nameKey: "stripe", icon: "💳", defaultCurrencies: ["SAR", "AED", "USD", "KWD", "EUR"] },
  { id: "tamara", nameKey: "tamara", badgeKey: "tamaraBadge", icon: "✨", defaultCurrencies: ["SAR", "AED", "KWD"] },
  { id: "tabby", nameKey: "tabby", badgeKey: "tabbyBadge", icon: "🛍️", defaultCurrencies: ["SAR", "AED", "KWD"] },
] as const;

export function isGatewaySupportedForCurrency(
  gatewayId: string,
  currencyCode: string,
  liveGateways?: PublicGatewayOption[]
): boolean {
  const code = currencyCode.trim().toUpperCase();
  const live = liveGateways?.find((g) => g.code === gatewayId);
  if (live) {
    return !live.supportedCurrencies?.length || live.supportedCurrencies.includes(code);
  }
  const fb = SUBSCRIPTION_GATEWAY_IDS.find((g) => g.id === gatewayId);
  if (!fb) return true;
  return (fb.defaultCurrencies as readonly string[]).includes(code);
}
