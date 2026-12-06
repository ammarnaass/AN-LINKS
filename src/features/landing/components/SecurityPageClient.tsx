"use client";

import React from "react";
import { ShieldCheck, Key, Server, Lock, CheckCircle2, ShieldAlert } from "lucide-react";
import { useTranslation, getDictionary } from "@/shared/i18n";
import { LegalPageShell } from "./LegalPageShell";

const PILLAR_ICONS = [
  <Key key="key" className="w-5 h-5 text-primary" />,
  <Lock key="lock" className="w-5 h-5 text-emerald-400" />,
  <Server key="server" className="w-5 h-5 text-blue-400" />,
  <ShieldAlert key="alert" className="w-5 h-5 text-amber-400" />,
];

export function SecurityPageClient() {
  const { locale } = useTranslation();
  const sec = getDictionary(locale).legal.security;

  return (
    <LegalPageShell
      badgeIcon={<ShieldCheck className="w-3.5 h-3.5" />}
      badgeText={sec.badge}
      title={sec.title}
      subtitle={sec.subtitle}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sec.pillars.map((pillar, i) => (
          <div
            key={i}
            className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-3"
          >
            <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center">
              {PILLAR_ICONS[i]}
            </div>
            <h3 className="font-bold text-base text-on-surface">{pillar.title}</h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">{pillar.desc}</p>
          </div>
        ))}
      </div>

      <div className="p-6 rounded-2xl bg-surface-container-low border border-primary/20 space-y-4">
        <div className="flex items-center gap-2 text-primary font-bold">
          <CheckCircle2 className="w-5 h-5" />
          <h3>{sec.complianceTitle}</h3>
        </div>
        <p className="text-xs text-on-surface-variant leading-relaxed">{sec.complianceDesc}</p>
      </div>
    </LegalPageShell>
  );
}
