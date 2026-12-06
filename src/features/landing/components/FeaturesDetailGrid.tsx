"use client";

import React from "react";
import Link from "next/link";
import { getFeaturesPageContent } from "../constants/i18n";
import { BentoTile } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import {
  ShieldCheck,
  ShoppingBag,
  BarChart3,
  Palette,
  Clock,
  QrCode,
  Globe,
  Zap,
  ArrowRight,
} from "lucide-react";

const FEATURE_ICONS: Record<string, React.ReactNode> = {
  "link-sentinel": <ShieldCheck className="w-6 h-6 text-amber-400" />,
  "digital-commerce": <ShoppingBag className="w-6 h-6 text-primary" />,
  "utm-analytics": <BarChart3 className="w-6 h-6 text-tertiary" />,
  "bento-customization": <Palette className="w-6 h-6 text-secondary" />,
  "smart-scheduling": <Clock className="w-6 h-6 text-emerald-400" />,
  "dynamic-qr": <QrCode className="w-6 h-6 text-cyan-400" />,
  "custom-domain": <Globe className="w-6 h-6 text-primary" />,
  "tracking-pixels": <Zap className="w-6 h-6 text-secondary" />,
};

const FEATURE_HREFS: Record<string, string> = {
  "link-sentinel": "/security",
  "digital-commerce": "/pricing",
  "utm-analytics": "/register",
  "bento-customization": "/#live-demos",
  "smart-scheduling": "/register",
  "dynamic-qr": "/register",
  "custom-domain": "/pricing",
  "tracking-pixels": "/pricing",
};

export function FeaturesDetailGrid() {
  const { t, locale } = useTranslation();
  const { detailedFeatures } = getFeaturesPageContent(locale);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {detailedFeatures.map((item) => {
          const glow =
            item.id === "link-sentinel"
              ? "tertiary"
              : item.id === "bento-customization"
                ? "secondary"
                : "primary";

          return (
            <BentoTile
              key={item.id}
              id={item.id}
              colSpan={1}
              glowColor={glow}
              icon={FEATURE_ICONS[item.id] || <Zap className="w-6 h-6 text-primary" />}
              title={item.title}
              description={item.description}
              badge={item.badge}
            >
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-on-surface-variant font-mono font-bold">
                  {item.metrics}
                </span>
                <Link
                  href={FEATURE_HREFS[item.id] || "/pricing"}
                  className="text-primary font-semibold flex items-center gap-1 hover:underline transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                >
                  <span>{t("common.learnMore")}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </BentoTile>
          );
        })}
      </div>
    </section>
  );
}
