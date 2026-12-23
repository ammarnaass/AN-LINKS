import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getLandingContent } from "@/features/landing/constants/i18n";

const BANNED = [
  "50,000",
  "50 ألف",
  "50 000",
  "4.9/5",
  "عبدالعزيز القرني",
  "نورة الصالح",
  "طارق الدوسري",
  "مدار تك",
  "أكاديمية نون",
  "شبكة أثر",
  "350ms - 800ms",
  "تُحتسب البوتات",
  "تنسيق مكسور مع الخطوط العربية",
  "PartnersMarqueeSection",
  "TestimonialsSection",
  "AlternativeComparison",
  "المنصة العربية الأولى",
  "أكثر من 30 خطاً",
  "أكثر من 120 قالباً",
  "Over 120 templates",
  "Plus de 120 modèles",
  "فيصل الشمري",
  "سارة المهيدب",
  "متجر نبتة وخزف",
  "بودكاست زاوية أخرى",
  "د. سلمان المهنا",
  "RAWABET15",
  "ANLINKS15",
  "aida-public",
  "▲ 34.6%",
  "+14,280",
];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

describe("marketing honesty", () => {
  it("contains no fabricated proof, testimonial names, or competitor claims in landing sources", () => {
    const files = [
      ...walk("src/features/landing"),
      "src/shared/i18n/utils/api-messages.ts",
    ].filter((file) => /\.(ts|tsx)$/.test(file));
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const phrase of BANNED) {
        expect(content, `${file} contains ${phrase}`).not.toContain(phrase);
      }
    }
  });

  it("exposes only verifiable hero proof keys in every locale", () => {
    for (const locale of ["ar", "en", "fr"] as const) {
      const proof = getLandingContent(locale).heroProof as Record<string, string>;
      expect(Object.keys(proof).sort()).toEqual(["available", "localPayments", "noCard", "rtl"]);
    }
  });
});
