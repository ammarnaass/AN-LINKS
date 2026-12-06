import React from "react";
import { Metadata } from "next";
import { SecurityPageClient } from "@/features/landing";

export const metadata: Metadata = {
  title: "الأمان والموثوقية | AN LINKS",
  description: "معايير الأمان المتقدمة، التشفير، وحماية البنية التحتية لمنصة AN LINKS.",
};

export default function SecurityPage() {
  return <SecurityPageClient />;
}
