import React from "react";
import { Metadata } from "next";
import { FeaturesPageClient } from "@/features/landing";

export const metadata: Metadata = {
  title: "المميزات المتقدمة | منصة AN LINKS",
  description:
    "استكشف كافة مزايا منصة AN LINKS: فاحص الروابط الذكي (Link Sentinel)، بيع المنتجات الرقمية، إحصاءات خالية من البوتات، وتصميم بينتو عربي متطور.",
};

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}
