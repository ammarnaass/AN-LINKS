import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { getLandingContent } from "@/features/landing/constants/i18n";
import { arPricingPage } from "@/shared/i18n/dictionaries/ar.pricing";
import { enPricingPage } from "@/shared/i18n/dictionaries/en.pricing";
import { frPricingPage } from "@/shared/i18n/dictionaries/fr.pricing";

const rootDicts = ["ar", "en", "fr"].map((l) =>
  fs.readFileSync(`src/shared/i18n/dictionaries/${l}.ts`, "utf8")
);
const pricingDicts = [arPricingPage, enPricingPage, frPricingPage];
const pricingSources = ["ar", "en", "fr"].map((l) =>
  fs.readFileSync(`src/shared/i18n/dictionaries/${l}.pricing.ts`, "utf8")
);

describe("positioning and pricing copy consistency", () => {
  it("removes #1/first claims from every hero dictionary and public metadata", () => {
    for (const src of rootDicts) {
      expect(src).not.toMatch(/#1|الأولى|La plateforme #1/);
    }
    const apiMessages = fs.readFileSync("src/shared/i18n/utils/api-messages.ts", "utf8");
    expect(apiMessages).not.toMatch(/الأولى|#1|first/i);
    expect(apiMessages).toContain("AN LINKS | منصة صفحات الروابط والـ Bio");
  });

  it("states Arabic-first commerce, local payments, and paid-plan 0% commission in every hero", () => {
    const heroBlock = (src: string) => src.slice(src.indexOf("hero:"), src.indexOf("auth:", src.indexOf("hero:")));
    expect(heroBlock(rootDicts[0])).toContain("RTL");
    expect(heroBlock(rootDicts[0])).toContain("مدفوعات محلية");
    expect(heroBlock(rootDicts[0])).toContain("0%");
    expect(heroBlock(rootDicts[1])).toContain("RTL");
    expect(heroBlock(rootDicts[1])).toContain("local payments");
    expect(heroBlock(rootDicts[1])).toContain("0%");
    expect(heroBlock(rootDicts[2])).toContain("RTL");
    expect(heroBlock(rootDicts[2])).toContain("paiements locaux");
    expect(heroBlock(rootDicts[2])).toContain("0 %");
  });

  it("contains no legacy 5-link or 10%-commission free-plan copy in pricing/landing locales", () => {
    for (const src of pricingSources) {
      expect(src).not.toMatch(/حتى 5 روابط|Up to 5 links|Jusqu'à 5 liens|عمولة 10%|10% fee|10 % commission/);
      expect(src).not.toContain("روابط المائية");
    }
    for (const page of pricingDicts) {
      expect(page.plans.free.features.join(" ")).toMatch(/15/);
      expect(page.comparison.rows.map((r) => `${r.free}`).join(" ")).toMatch(/5\s?%/);
    }
    for (const locale of ["ar", "en", "fr"] as const) {
      const content = getLandingContent(locale);
      const freeTierText = content.pricing.tiers[0].features.map((f) => f.text).join(" ");
      const faqText = content.faq.items.map((f) => `${f.question} ${f.answer}`).join(" ");
      expect(freeTierText).toContain("15");
      expect(`${freeTierText} ${faqText}`).not.toMatch(/حتى 5 روابط|Up to 5|Jusqu'à 5|عمولة 10%|10% fee|10 % commission/);
    }
  });
});
