import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SocialLinksEditor } from "@/features/links/components/SocialLinksEditor";

describe("Phase 28 Cleanup & Consistency", () => {
  it("renders socials quota counter in SocialLinksEditor", () => {
    const html = renderToStaticMarkup(
      React.createElement(SocialLinksEditor, {
        socials: [
          { id: "s1", network: "youtube", url: "https://youtube.com/@a", position: 0 },
        ],
        onSocialsChange: () => {},
        maxSocials: 20,
      })
    );
    expect(html).toContain("1 منصات متصلة");
    expect(html).toContain("(الحد 20)");
  });

  it("does not hardcode http://localhost:3000/admin or seed demo fixtures in prisma/seed.ts", () => {
    const seedSrc = fs.readFileSync(path.resolve(process.cwd(), "prisma/seed.ts"), "utf8");
    expect(seedSrc).not.toContain('"http://localhost:3000/admin"');
    expect(seedSrc).not.toContain("seedFamousCreators");
    expect(seedSrc).not.toContain("seedNotifications");
    expect(seedSrc).not.toContain("seedFathiAccount");
  });

  it("imports ProfileData from shared types without legacy BioPageContent or circular bio imports in MobilePreview.tsx", () => {
    const mobileSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/links/components/MobilePreview.tsx"),
      "utf8"
    );
    expect(mobileSrc).toContain('from "@/shared/types/theme-profile.types"');
    expect(mobileSrc).not.toContain('from "@/features/bio"');
    expect(mobileSrc).not.toContain("@/components/public/BioPageContent");
  });
});
