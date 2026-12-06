import React from "react";
import { Metadata } from "next";
import { PrivacyPageClient } from "@/features/landing";

export const metadata: Metadata = {
  title: "سياسة الخصوصية وحماية البيانات | AN LINKS",
  description:
    "سياسة حماية البيانات الشخصية والخصوصية المتبعة في منصة AN LINKS وفقاً لنظام حماية البيانات الشخصية (PDPL).",
};

export default function PrivacyPage() {
  return <PrivacyPageClient />;
}
