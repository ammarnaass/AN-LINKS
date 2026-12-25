import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { normalizeCurrencyCode } from "@/shared/lib/money";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { persistUserPreferredCurrency } from "@/shared/server/currency-preference.server";
import type { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

type CommercialApiCopy = ReturnType<typeof getCommercialApiCopy>;

export interface CurrencySelectionOutcome {
  status: number;
  payload: unknown;
  currencyCookie?: string;
}

/** Validate and persist an explicit visitor/user display currency preference. */
export async function selectCurrencyForRequest(params: {
  body: { currency?: unknown };
  copy: CommercialApiCopy;
}): Promise<CurrencySelectionOutcome> {
  const { body, copy } = params;
  const requested = typeof body.currency === "string" ? normalizeCurrencyCode(body.currency) : "";
  if (!requested) {
    return { status: 400, payload: { success: false, error: copy.currencyCodeReq } };
  }

  const catalog = await getActiveCurrencyCatalog();
  const matched = catalog.currencies.find((c) => c.code === requested && c.isActive);
  if (!matched) {
    return { status: 400, payload: { success: false, error: copy.currencyNotActive } };
  }

  const session = await getServerSession(authOptions).catch(() => null);
  if (session?.user?.id) {
    await persistUserPreferredCurrency(session.user.id, matched.code);
  }

  return {
    status: 200,
    payload: {
      success: true,
      currency: matched.code,
      baseCurrency: catalog.baseCurrency,
    },
    currencyCookie: matched.code,
  };
}
