import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { AudienceCrmStudio } from "@/features/crm/components/AudienceCrmStudio";
import { LOCALE_COOKIE_NAME, getDictionary, normalizeLocale } from "@/shared/i18n";
import { CrmPageHeader } from "./CrmPageHeader";

export async function generateMetadata(): Promise<Metadata> {
  const store = await cookies();
  const locale = normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value);
  const dict = getDictionary(locale);
  return {
    title: `${dict.dashboard.navCrm} | AN LINKS`,
  };
}

export default function CrmDashboardPage() {
  return (
    <div className="space-y-6">
      <CrmPageHeader />
      <AudienceCrmStudio />
    </div>
  );
}
