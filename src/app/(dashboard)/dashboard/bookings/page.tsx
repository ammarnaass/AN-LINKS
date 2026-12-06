import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { AppointmentsStudio } from "@/features/appointments/components/AppointmentsStudio";
import { LOCALE_COOKIE_NAME, getDictionary, normalizeLocale } from "@/shared/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const store = await cookies();
  const locale = normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value);
  const dict = getDictionary(locale);
  return {
    title: `${dict.dashboard.navBookings} | AN LINKS`,
  };
}

export default function AppointmentsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <AppointmentsStudio />
    </div>
  );
}
