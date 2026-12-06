import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { NewsletterManagementStudio } from "@/features/newsletter";
import { EmailDripCard } from "@/features/newsletter/components/EmailDripCard";
import { LOCALE_COOKIE_NAME, getDictionary, normalizeLocale } from "@/shared/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const store = await cookies();
  const locale = normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value);
  const dict = getDictionary(locale);
  return {
    title: `${dict.dashboard.navNewsletter} | AN LINKS`,
  };
}

export default function DashboardNewsletterPage() {
  return (
    <div className="max-w-7xl mx-auto w-full space-y-6">
      <NewsletterManagementStudio />
      <EmailDripCard />
    </div>
  );
}
