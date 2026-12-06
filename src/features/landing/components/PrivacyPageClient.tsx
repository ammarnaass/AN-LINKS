"use client";

import React from "react";
import { Shield, Eye, Lock, Database, UserCheck, Mail } from "lucide-react";
import { useTranslation, getDictionary } from "@/shared/i18n";
import { LegalPageShell } from "./LegalPageShell";

export function PrivacyPageClient() {
  const { locale } = useTranslation();
  const p = getDictionary(locale).legal.privacy;

  return (
    <LegalPageShell
      badgeIcon={<Shield className="w-3.5 h-3.5" />}
      badgeText={p.badge}
      badgeToneClass="bg-emerald-500/10 text-emerald-400"
      title={p.title}
      subtitle={p.updatedAt}
    >
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Database className="w-5 h-5" />
          <h2>{p.s1Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{p.s1Intro}</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm text-on-surface-variant ps-2">
          {p.s1Items.map((item, idx) => (
            <li key={idx}>
              <strong>{item.label}</strong> {item.text}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Eye className="w-5 h-5" />
          <h2>{p.s2Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{p.s2Intro}</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm text-on-surface-variant ps-2">
          {p.s2Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Lock className="w-5 h-5" />
          <h2>{p.s3Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{p.s3Intro}</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm text-on-surface-variant ps-2">
          {p.s3Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <UserCheck className="w-5 h-5" />
          <h2>{p.s4Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{p.s4Intro}</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm text-on-surface-variant ps-2">
          {p.s4Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 pt-4 border-t border-outline-variant/30">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Mail className="w-5 h-5" />
          <h2>{p.s5Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">
          {p.s5Intro}{" "}
          <a href="mailto:privacy@anlinks.dev" className="text-primary font-mono underline" dir="ltr">
            privacy@anlinks.dev
          </a>
        </p>
      </section>
    </LegalPageShell>
  );
}
