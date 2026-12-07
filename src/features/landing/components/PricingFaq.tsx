"use client";

import React, { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { getDictionary, useTranslation } from "@/shared/i18n";

export function PricingFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const { locale, t } = useTranslation();
  const faqItems = getDictionary(locale).pricingPage.faq.items;

  return (
    <div className="py-16 max-w-3xl mx-auto px-4">
      <div className="text-center space-y-2 mb-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container text-xs text-on-surface-variant">
          <HelpCircle className="w-3.5 h-3.5 text-primary" />
          <span>{t("pricingPage.faq.badge")}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-on-surface">
          {t("pricingPage.faq.title")}
        </h2>
      </div>

      <div className="space-y-3">
        {faqItems.map((faq, idx) => {
          const isOpen = openIdx === idx;
          const triggerId = `pricing-faq-trigger-${idx}`;
          const panelId = `pricing-faq-panel-${idx}`;
          return (
            <div
              key={idx}
              className="rounded-2xl bg-surface-container/60 border border-outline-variant/25 overflow-hidden transition-all duration-200"
            >
              <button
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full py-4 px-6 text-start flex items-center justify-between gap-4 font-bold text-sm text-on-surface hover:text-primary transition-colors"
              >
                <span>{faq.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0 ${
                    isOpen ? "rotate-180 text-primary" : ""
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="px-6 pb-5 pt-1 text-xs sm:text-sm text-on-surface-variant leading-relaxed border-t border-outline-variant/20"
                >
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
