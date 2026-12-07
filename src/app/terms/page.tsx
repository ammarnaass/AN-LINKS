import React from "react";
import { Metadata } from "next";
import { TermsPageClient } from "@/features/landing";
import { resolveServerLocale } from "@/shared/i18n/utils/server-locale";
import { getPublicMetadataCopy } from "@/shared/i18n/utils/api-messages";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const copy = getPublicMetadataCopy(locale);
  return { title: copy.termsTitle, description: copy.termsDesc };
}

export default function TermsPage() {
  return <TermsPageClient />;
}
