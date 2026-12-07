import { Metadata } from "next";
import { LandingPageClient } from "@/features/landing";
import { resolveServerLocale } from "@/shared/i18n/utils/server-locale";
import { getPublicMetadataCopy } from "@/shared/i18n/utils/api-messages";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const copy = getPublicMetadataCopy(locale);
  return {
    title: copy.homeTitle,
    description: copy.homeDesc,
    openGraph: {
      title: copy.homeTitle,
      description: copy.homeDesc,
      siteName: "AN LINKS",
      locale: copy.ogLocale,
      type: "website",
    },
  };
}

export default function LandingPage() {
  return <LandingPageClient />;
}
