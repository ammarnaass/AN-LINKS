import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as fs from "node:fs";
import * as path from "node:path";
import { I18nProvider } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";
import * as sharedUi from "@/shared/ui";
import AdminConsolePage from "@/app/(admin)/admin/page";
import { AdminSidebar } from "@/features/admin/components/AdminSidebar";
import { AdminUsersTab } from "@/features/admin/components/AdminUsersTab";
import { AdminAnalyticsTab } from "@/features/admin/components/AdminAnalyticsTab";
import { AdminSettingsTab } from "@/features/admin/components/AdminSettingsTab";
import { AdminReportsTab } from "@/features/admin/components/AdminReportsTab";
import { AdminSessionsTab } from "@/features/admin/components/AdminSessionsTab";
import { AdminEditLocationModal } from "@/features/admin/components/AdminEditLocationModal";
import { AdminBookingsTab } from "@/features/admin/components/bookings/AdminBookingsTab";
import { AdminNfcOrdersTab } from "@/features/admin/components/nfc/AdminNfcOrdersTab";
import { AdminLinksContainer } from "@/features/admin/components/links/AdminLinksContainer";
import { AdminNotificationsTab } from "@/features/admin/components/notifications/AdminNotificationsTab";
import { AdminNewsletterTab } from "@/features/admin/components/newsletter/AdminNewsletterTab";
import { AdminFinancialsContainer } from "@/features/admin/components/payments/AdminFinancialsContainer";
import { AdminSubscriptionsContainer } from "@/features/admin/components/subscriptions/AdminSubscriptionsContainer";
import { DEFAULT_PLATFORM_SETTINGS } from "@/features/admin/services/admin.defaults";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({
    data: {
      user: {
        id: "admin-1",
        name: "Admin User",
        username: "sysadmin",
        email: "admin@anlinks.dev",
        role: "ADMIN",
      },
    },
    status: "authenticated",
  })),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin",
}));

const ARABIC_RE = /[\u0600-\u06FF]/;

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

describe("Task 4A: Shared ConfirmActionModal, Server-Side Admin Users Search & Full /admin i18n/RTL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("exports ConfirmActionModal with accessible dialog semantics and prompt mode, and removes font-cairo from AppButton", () => {
    const ConfirmActionModal = (sharedUi as Record<string, unknown>).ConfirmActionModal as React.ComponentType<any>;
    expect(ConfirmActionModal).toBeDefined();

    const closedHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <ConfirmActionModal
          isOpen={false}
          title="Delete User"
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />
      </I18nProvider>
    );
    expect(closedHtml).toBe("");

    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <ConfirmActionModal
          isOpen={true}
          title="Cancel Booking"
          description="Provide a reason for administrative cancellation."
          inputLabel="Cancellation Reason"
          defaultValue="Admin cancellation"
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />
      </I18nProvider>
    );
    expect(enHtml).toContain('role="dialog"');
    expect(enHtml).toContain('aria-modal="true"');
    expect(enHtml).toContain('aria-labelledby=');
    expect(enHtml).toContain('dir="ltr"');
    expect(enHtml).toContain("Cancel Booking");
    expect(enHtml).toContain("Cancellation Reason");
    expect(enHtml).toContain("Admin cancellation");
    expect(enHtml).not.toMatch(ARABIC_RE);

    const btnHtml = renderToStaticMarkup(<AppButton>Save</AppButton>);
    expect(btnHtml).not.toContain("font-cairo");
  });

  it("renders AdminUsersTab with Pro filter pill, server-driven users list, and full EN/FR localization", () => {
    const serverUsers = [
      {
        id: "u1",
        email: "alice@example.com",
        username: "alice",
        role: "USER",
        isSuspended: false,
        createdAt: "2026-10-01T00:00:00.000Z",
        displayName: "Alice",
        location: "Paris",
        linksCount: 4,
        reportsCount: 0,
        deletionRequestedAt: null,
      },
    ];

    for (const locale of ["en", "fr"] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminUsersTab
            users={serverUsers}
            searchQuery="non-matching-query-from-server"
            statusFilter="pro"
            onSearchChange={vi.fn()}
            onStatusFilterChange={vi.fn()}
            onToggleSuspend={vi.fn()}
            onToggleRole={vi.fn()}
            onDeleteUser={vi.fn()}
            pagination={{ page: 1, pageSize: 50, totalCount: 140, totalPages: 3 }}
            onPageChange={vi.fn()}
          />
        </I18nProvider>
      );

      expect(html).not.toContain('dir="rtl"');
      expect(html).toContain('dir="ltr"');
      expect(html).not.toMatch(ARABIC_RE);
      // Must NOT drop server-returned rows with a local filter
      expect(html).toContain("Alice");
      expect(html).toContain("@alice");
      expect(html).toContain("140");
      expect(html).toContain("Pro");
    }
  });

  it("wires debounced search and status filter to /api/admin/users in useAdminConsole", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/admin/users")) {
        const parsed = new URL(url, "http://localhost");
        const q = parsed.searchParams.get("search") || "";
        const st = parsed.searchParams.get("status") || "all";
        const pg = Number(parsed.searchParams.get("page") || "1");
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            users: [
              {
                id: `u-${st}-${pg}`,
                email: `${q || "user"}@anlinks.dev`,
                username: q || "user_1",
                role: "USER",
                isSuspended: false,
                createdAt: "2026-11-01T00:00:00.000Z",
                displayName: q ? `Match:${q}` : "Default User",
                location: null,
                linksCount: 12,
                reportsCount: 0,
              },
            ],
            pagination: { page: pg, pageSize: 50, totalCount: st === "pro" ? 7 : 120, totalPages: 3 },
          }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { useAdminConsole } = await import("@/features/admin/hooks/useAdminConsole");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const internals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    const prevH = internals.H;
    const states: unknown[] = [];
    const refs: Array<{ current: unknown }> = [];
    const effects: Array<{ cb: () => (() => void) | void; cleanup?: (() => void) | void }> = [];
    let sIdx = 0;
    let rIdx = 0;
    let mounted = false;

    internals.H = {
      useState: (init: unknown) => {
        const idx = sIdx++;
        if (states.length <= idx) states[idx] = typeof init === "function" ? (init as () => unknown)() : init;
        return [states[idx], (v: unknown) => { states[idx] = typeof v === "function" ? (v as (p: unknown) => unknown)(states[idx]) : v; }];
      },
      useRef: (init: unknown) => {
        const idx = rIdx++;
        if (refs.length <= idx) refs[idx] = { current: init };
        return refs[idx];
      },
      useEffect: (cb: () => (() => void) | void) => {
        if (!mounted) effects.push({ cb });
      },
      useCallback: <F extends (...args: never[]) => unknown>(cb: F) => cb,
    };

    const useHarnessConsole = () => {
      sIdx = 0;
      rIdx = 0;
      return useAdminConsole();
    };

    try {
      let hook = useHarnessConsole();
      mounted = true;
      for (const eff of effects) eff.cleanup = eff.cb();
      await vi.advanceTimersByTimeAsync(10);
      hook = useHarnessConsole();

      const userUrls = () =>
        fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.startsWith("/api/admin/users"));

      expect(userUrls()[0]).toContain("page=1&pageSize=50&search=&status=all");

      await hook.loadUsersPage(3);
      expect(userUrls().at(-1)).toContain("page=3&pageSize=50&search=&status=all");

      const callsBeforeDebounce = userUrls().length;
      hook.setUserSearch("ammar ben");
      expect(userUrls().length).toBe(callsBeforeDebounce);

      await vi.advanceTimersByTimeAsync(260);
      expect(userUrls().at(-1)).toContain("page=1&pageSize=50&search=ammar%20ben&status=all");

      hook.setUserStatus("pro");
      await vi.advanceTimersByTimeAsync(10);
      expect(userUrls().at(-1)).toContain("page=1&pageSize=50&search=ammar%20ben&status=pro");

      hook = useHarnessConsole();
      expect(hook.users[0]?.displayName).toBe("Match:ammar ben");
      expect(hook.usersPagination).toEqual({ page: 1, pageSize: 50, totalCount: 7, totalPages: 3 });
    } finally {
      for (const eff of effects) if (typeof eff.cleanup === "function") eff.cleanup();
      internals.H = prevH;
      vi.unstubAllGlobals();
    }
  });

  it("renders AdminConsolePage and AdminSidebar with LanguageSwitcher, dir=ltr, font-sans, and zero Arabic in EN and FR", () => {
    for (const locale of ["en", "fr"] as const) {
      const pageHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminConsolePage />
        </I18nProvider>
      );

      expect(pageHtml).not.toContain('dir="rtl"');
      expect(pageHtml).toContain('dir="ltr"');
      expect(pageHtml).toContain("font-sans");
      expect(pageHtml).not.toContain("font-cairo");
      expect(pageHtml).toContain(locale.toUpperCase());
      expect(pageHtml).not.toMatch(ARABIC_RE);

      const sidebarHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminSidebar activeTab="analytics" onTabChange={vi.fn()} isOpenMobile={true} />
        </I18nProvider>
      );
      expect(sidebarHtml).not.toContain('dir="rtl"');
      expect(sidebarHtml).toContain('dir="ltr"');
      expect(sidebarHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("localizes remaining /admin tabs and modals cleanly in EN and FR with honest Link Sentinel copy", () => {
    for (const locale of ["en", "fr"] as const) {
      const analyticsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminAnalyticsTab
            data={{
              mrr: 1200,
              mrrGrowthRate: 12,
              proSubscribersCount: 15,
              totalUsers: 80,
              activeUsers: 75,
              totalLinks: 320,
              totalPlatformClicks: 4500,
              totalPlatformViews: 12000,
              chartData: [{ date: "2026-12-01", revenue: 100, users: 2, clicks: 40 }],
              topCreators: [
                {
                  id: "c1",
                  username: "ammar",
                  displayName: "Ammar",
                  avatarUrl: undefined,
                  linksCount: 5,
                  viewsCount: 200,
                  revenue: 300,
                },
              ],
              recentTransactions: [],
            }}
          />
        </I18nProvider>
      );
      expect(analyticsHtml).not.toMatch(ARABIC_RE);
      expect(analyticsHtml).not.toContain('dir="rtl"');

      const settingsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminSettingsTab settings={DEFAULT_PLATFORM_SETTINGS} onUpdateSettings={vi.fn()} />
        </I18nProvider>
      );
      expect(settingsHtml).not.toMatch(ARABIC_RE);
      expect(settingsHtml).not.toContain('dir="rtl"');
      expect(settingsHtml).not.toContain("24/7");

      const reportsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminReportsTab
            reports={[
              {
                id: "rep-1",
                username: "spammer",
                reason: "Spam",
                details: "Spam links",
                reporterIp: "1.2.3.4",
                status: "PENDING",
                createdAt: "2026-12-01T00:00:00.000Z",
              },
            ]}
            onUpdateStatus={vi.fn()}
          />
        </I18nProvider>
      );
      expect(reportsHtml).not.toMatch(ARABIC_RE);
      expect(reportsHtml).not.toContain('dir="rtl"');

      const sessionsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminSessionsTab
            sessions={[
              {
                id: "ses-1",
                sessionToken: "tok-1",
                userId: "u1",
                userEmail: "user@anlinks.dev",
                username: "user1",
                userRole: "USER",
                userAgent: "Mozilla/5.0",
                deviceType: "desktop",
                browser: "Chrome",
                os: "Linux",
                ipAddress: "127.0.0.1",
                lastActive: "2026-12-01T12:00:00.000Z",
                createdAt: "2026-12-01T10:00:00.000Z",
                expiresAt: "2026-12-08T00:00:00.000Z",
                isCurrent: false,
              },
            ]}
            onRevokeSession={vi.fn()}
          />
        </I18nProvider>
      );
      expect(sessionsHtml).not.toMatch(ARABIC_RE);

      const modalHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminEditLocationModal
            isOpen={true}
            onClose={vi.fn()}
            user={{
              id: "u1",
              email: "user@anlinks.dev",
              username: "user1",
              role: "USER",
              isSuspended: false,
              createdAt: "2026-12-01T00:00:00.000Z",
              displayName: "User One",
              location: "London",
              linksCount: 2,
              reportsCount: 0,
            }}
            onSave={vi.fn()}
          />
        </I18nProvider>
      );
      expect(modalHtml).not.toMatch(ARABIC_RE);
      expect(modalHtml).toContain('aria-labelledby=');

      const bookingsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminBookingsTab />
        </I18nProvider>
      );
      expect(bookingsHtml).not.toMatch(ARABIC_RE);

      const nfcHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminNfcOrdersTab />
        </I18nProvider>
      );
      expect(nfcHtml).not.toMatch(ARABIC_RE);

      const linksHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminLinksContainer />
        </I18nProvider>
      );
      expect(linksHtml).not.toMatch(ARABIC_RE);

      const notifHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminNotificationsTab />
        </I18nProvider>
      );
      expect(notifHtml).not.toMatch(ARABIC_RE);

      const newsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminNewsletterTab />
        </I18nProvider>
      );
      expect(newsHtml).not.toMatch(ARABIC_RE);

      const finHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminFinancialsContainer />
        </I18nProvider>
      );
      expect(finHtml).not.toMatch(ARABIC_RE);

      const subHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AdminSubscriptionsContainer />
        </I18nProvider>
      );
      expect(subHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("removes all hardcoded dir=rtl, ar-SA, native confirm/prompt/alert, and physical directional classes from /admin source files", () => {
    const adminFiles = [
      path.join(process.cwd(), "src/app/(admin)/admin/page.tsx"),
      ...walkFiles(path.join(process.cwd(), "src/features/admin/components")),
    ];

    for (const file of adminFiles) {
      const rel = path.relative(process.cwd(), file);
      const src = fs.readFileSync(file, "utf8");
      expect(src, `${rel} still contains dir="rtl"`).not.toContain('dir="rtl"');
      expect(src, `${rel} still contains hardcoded ar-SA`).not.toContain('"ar-SA"');
      expect(src, `${rel} still contains native confirm/prompt/alert`).not.toMatch(
        /\b(window\.confirm|window\.prompt|window\.alert|confirm\(|prompt\(|alert\()/
      );
      expect(src, `${rel} still contains physical directional CSS`).not.toMatch(
        /(?<![:\w-])(text-right|text-left|border-l\b|border-r\b|pl-\d|pr-\d|ml-\d|mr-\d|right-\d|-right-\d|left-\d|-left-\d|rounded-l-|rounded-r-)/
      );
    }
  });
});
