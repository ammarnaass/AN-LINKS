import React from "react";
import { Metadata } from "next";
import { SecurityPageClient } from "@/features/landing";
import { resolveServerLocale } from "@/shared/i18n/utils/server-locale";
import { getPublicMetadataCopy } from "@/shared/i18n/utils/api-messages";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const copy = getPublicMetadataCopy(locale);
  return { title: copy.securityTitle, description: copy.securityDesc };
}

export default function SecurityPage() {
  return <SecurityPageClient />;
}
