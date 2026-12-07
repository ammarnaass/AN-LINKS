import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getDictionary, LOCALE_COOKIE_NAME, normalizeLocale } from "@/shared/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const dict = getDictionary(locale);
  return {
    title: dict.pricingPage.card.metaTitle,
    description: dict.pricingPage.card.metaDesc,
  };
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
