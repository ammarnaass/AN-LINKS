import React from "react";
import { Metadata } from "next";
import { TermsPageClient } from "@/features/landing";

export const metadata: Metadata = {
  title: "شروط الاستخدام والخدمة | AN LINKS",
  description:
    "الشروط والضوابط المنظمة لاستخدام منصة AN LINKS وسياسات الاشتراكات وحوكمة المحتوى.",
};

export default function TermsPage() {
  return <TermsPageClient />;
}
