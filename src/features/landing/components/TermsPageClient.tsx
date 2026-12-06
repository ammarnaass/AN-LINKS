"use client";

import React from "react";
import { ShieldCheck, FileText, Scale, AlertTriangle, CreditCard, Mail } from "lucide-react";
import { useTranslation, getDictionary } from "@/shared/i18n";
import { LegalPageShell } from "./LegalPageShell";

export function TermsPageClient() {
  const { locale } = useTranslation();
  const terms = getDictionary(locale).legal.terms;

  return (
    <LegalPageShell
      badgeIcon={<Scale className="w-3.5 h-3.5" />}
      badgeText={terms.badge}
      title={terms.title}
      subtitle={terms.updatedAt}
    >
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <FileText className="w-5 h-5" />
          <h2>{terms.s1Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{terms.s1Body}</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <ShieldCheck className="w-5 h-5" />
          <h2>{terms.s2Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{terms.s2Body}</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-lg">
          <AlertTriangle className="w-5 h-5" />
          <h2>{terms.s3Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{terms.s3Intro}</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm text-on-surface-variant ps-2">
          {terms.s3Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
        <p className="text-xs text-on-surface-variant/80 bg-surface-container p-3 rounded-xl border border-outline-variant/30">
          {terms.s3Note}
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <CreditCard className="w-5 h-5" />
          <h2>{terms.s4Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{terms.s4Body}</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Scale className="w-5 h-5" />
          <h2>{terms.s5Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">{terms.s5Body}</p>
      </section>

      <section className="space-y-3 pt-4 border-t border-outline-variant/30">
        <div className="flex items-center gap-2 text-primary font-bold text-lg">
          <Mail className="w-5 h-5" />
          <h2>{terms.s6Title}</h2>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">
          {terms.s6Intro}{" "}
          <a href="mailto:legal@anlinks.dev" className="text-primary font-mono underline" dir="ltr">
            legal@anlinks.dev
          </a>
        </p>
      </section>
    </LegalPageShell>
  );
}
