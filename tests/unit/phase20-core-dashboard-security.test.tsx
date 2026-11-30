import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sanitizeSafeNavigationUrl, sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { escapeCsvCell, toCsvContent } from "@/shared/utils/csv";
import {
  createSignedLinkUnlockToken,
  verifySignedLinkUnlockToken,
  parseOptionalDate,
  validateLinkScheduleRange,
} from "@/features/links/server/link-validation.helper";
import {
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
} from "@/features/appointments/server/google-calendar.service";
import { LinkButton } from "@/features/bio/components/LinkButton";
import { PhoneScreenContent } from "@/shared/ui/phone/PhoneScreenContent";
import { ProfileEditorCard } from "@/features/appearance/components/ProfileEditorCard";
import { THEMES } from "@/features/appearance";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/appearance",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Phase 20: Core Dashboard Security, Gate Hardening & Preview Parity", () => {
  it("blocks protocol-relative //evil.com and internal app paths in thumbnail/navigation sanitizers", () => {
    expect(sanitizeSafeNavigationUrl("//evil.com/phish.png", { allowRelative: true }).valid).toBe(false);
    expect(sanitizeSafeNavigationUrl("/\\evil.com/phish.png", { allowRelative: true }).valid).toBe(false);
    expect(sanitizeSafeNavigationUrl("/uploads/avatar.webp", { allowRelative: true }).valid).toBe(true);

    expect(sanitizeThumbnailUrl("//evil.com/phish.png").valid).toBe(false);
    expect(sanitizeThumbnailUrl("/go/some-link-id").valid).toBe(false);
    expect(sanitizeThumbnailUrl("/uploads/../etc/passwd").valid).toBe(false);
    expect(sanitizeThumbnailUrl("/uploads/thumb-1.webp").valid).toBe(true);
    expect(sanitizeThumbnailUrl("https://images.unsplash.com/photo-1").valid).toBe(true);
  });

  it("neutralizes spreadsheet formula injection in CSV export cells", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(escapeCsvCell("+1+1")).toBe(`"'+1+1"`);
    expect(escapeCsvCell("-10")).toBe(`"'-10"`);
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe(`"'@SUM(A1:A2)"`);
    const csv = toCsvContent([
      ["Title", "URL"],
      [`=HYPERLINK("https://evil.com","click")`, "https://safe.example"],
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""https://evil.com"",""click"")"`);
  });

  it("signs and verifies PIN link unlock tokens cleanly without tampering", () => {
    const token = createSignedLinkUnlockToken("link-123");
    expect(verifySignedLinkUnlockToken(token, "link-123")).toBe(true);
    expect(verifySignedLinkUnlockToken(token, "other-link")).toBe(false);
    expect(verifySignedLinkUnlockToken(`${token}x`, "link-123")).toBe(false);
  });

  it("rejects invalid dates and inverted schedule ranges in link validation", () => {
    expect(parseOptionalDate("not-a-date", "البدء").valid).toBe(false);
    const s = parseOptionalDate("2026-12-10T10:00:00Z");
    const e = parseOptionalDate("2026-12-01T10:00:00Z");
    expect(s.valid && e.valid).toBe(true);
    expect(validateLinkScheduleRange(s.value, e.value)).toBeTruthy();
  });

  it("gates PIN-locked YouTube/Spotify embeds behind LinkGateModal instead of embedding raw URLs", () => {
    const html = renderToStaticMarkup(
      <LinkButton
        link={{
          id: "yt-locked",
          title: "فيديو حصري",
          url: "",
          type: "YOUTUBE",
          isActive: true,
          position: 0,
          hasPin: true,
          isSensitive: false,
        }}
      />
    );
    expect(html).not.toContain("<iframe");
    expect(html).toContain("فيديو حصري");
  });

  it("excludes archived/out-of-schedule links and pins priority links inside PhoneScreenContent", () => {
    const html = renderToStaticMarkup(
      <PhoneScreenContent
        displayName="مبدع"
        username="creator"
        links={[
          { id: "1", title: "Archived Link", url: "https://ex.com/arch", isActive: true, isArchived: true },
          { id: "2", title: "Normal First", url: "https://ex.com/n", isActive: true, isPinned: false },
          { id: "3", title: "Pinned Top", url: "https://ex.com/p", isActive: true, isPinned: true },
        ]}
      />
    );
    expect(html).not.toContain("Archived Link");
    expect(html.indexOf("Pinned Top")).toBeLessThan(html.indexOf("Normal First"));
  });

  it("renders read-only identity header in Appearance ProfileEditorCard with link to Settings", () => {
    const html = renderToStaticMarkup(
      <ProfileEditorCard
        profile={{
          displayName: "أحمد",
          bio: "مصمم واجهات",
          themeKey: "layanDark",
          accentColor: "#4edea3",
          buttonStyle: "filled",
          borderRadius: "rounded-xl",
          font: "Cairo",
        }}
        currentTheme={THEMES.layanDark}
        onChange={vi.fn()}
      />
    );
    expect(html).toContain("/dashboard/settings?tab=profile");
    expect(html).not.toContain('placeholder="اكتب نبذة قصيرة');
  });

  it("signs and verifies Google Calendar OAuth state against tampering", () => {
    const orig = process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_ID = "client-123";
    try {
      const authUrl = buildGoogleCalendarAuthUrl("user-xyz", "https://anlinks.dev/api/appointments/calendar/callback");
      const stateParam = new URL(authUrl).searchParams.get("state")!;
      expect(verifyGoogleCalendarOAuthState(stateParam)).toEqual({ userId: "user-xyz" });

      const forged = Buffer.from(JSON.stringify({ userId: "victim", ts: Date.now(), sig: "forged" })).toString("base64url");
      expect(verifyGoogleCalendarOAuthState(forged)).toBeNull();
    } finally {
      process.env.GOOGLE_CLIENT_ID = orig;
    }
  });
});
