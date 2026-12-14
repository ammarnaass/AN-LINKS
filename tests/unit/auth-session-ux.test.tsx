import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const {
  mockNextAuthHandler, mockGetToken, mockSignOut, mockUseSession, mockRouterPush, mockRouterRefresh,
  mockLoginWithCredentials, mockGetServerAuthStatus, mockUserFindUnique, mockTwoFactorFindUnique, mockSearchParamsGet,
} = vi.hoisted(() => ({
  mockNextAuthHandler: vi.fn(), mockGetToken: vi.fn(), mockSignOut: vi.fn(), mockUseSession: vi.fn(),
  mockRouterPush: vi.fn(), mockRouterRefresh: vi.fn(), mockLoginWithCredentials: vi.fn(),
  mockGetServerAuthStatus: vi.fn(), mockUserFindUnique: vi.fn(), mockTwoFactorFindUnique: vi.fn(), mockSearchParamsGet: vi.fn(),
}));

vi.mock("next-auth", () => ({ default: vi.fn(() => mockNextAuthHandler) }));
vi.mock("next-auth/jwt", () => ({ getToken: mockGetToken }));
vi.mock("next-auth/react", () => ({ signOut: mockSignOut, useSession: mockUseSession, getProviders: vi.fn().mockResolvedValue({}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockRouterPush, refresh: mockRouterRefresh }), useSearchParams: () => ({ get: mockSearchParamsGet, toString: () => "" }) }));
vi.mock("@/features/auth/services/auth-credentials.client", () => ({ loginWithCredentials: mockLoginWithCredentials }));
vi.mock("@/features/auth/server/auth.options", () => ({ buildDynamicAuthOptions: vi.fn().mockResolvedValue({}) }));
vi.mock("@/features/auth/server/session-guard", () => ({ getServerAuthStatus: mockGetServerAuthStatus }));
vi.mock("@/shared/db", () => ({ prisma: { user: { findUnique: mockUserFindUnique }, userTwoFactorAuth: { findUnique: mockTwoFactorFindUnique }, securityAuditLog: { create: vi.fn().mockResolvedValue({}) } } }));

import { GET as nextAuthGet, POST as nextAuthPost } from "@/app/api/auth/[...nextauth]/route";
import { GET as security2faGet, POST as security2faPost } from "@/app/api/settings/security/2fa/route";
import { UserNavMenu } from "@/features/auth/components/UserNavMenu";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { SecurityTwoFactorCard } from "@/features/settings/components/security/SecurityTwoFactorCard";
import { OAUTH_2FA_COOKIE } from "@/features/auth/server/auth-constants";

function findEl(node: React.ReactNode, pred: (el: React.ReactElement<Record<string, unknown>>) => boolean): React.ReactElement<Record<string, unknown>> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findEl(item, pred);
      if (found) return found;
    }
    return null;
  }
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (el.props && pred(el)) return el;
  return el.props?.children ? findEl(el.props.children as React.ReactNode, pred) : null;
}

function createHookRunner<P>(Comp: (props: P) => React.ReactElement | null, props: P) {
  const internals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const states: unknown[] = [];
  const effects: Array<{ deps?: unknown[] }> = [];
  const render = (nextProps = props) => {
    let si = 0;
    let ei = 0;
    const prev = internals.H;
    internals.H = {
      useState: (init: unknown) => {
        const i = si++;
        if (!(i in states)) states[i] = typeof init === "function" ? (init as () => unknown)() : init;
        return [states[i], (v: unknown) => { states[i] = typeof v === "function" ? (v as (p: unknown) => unknown)(states[i]) : v; }];
      },
      useEffect: (fn: () => void, deps?: unknown[]) => {
        const i = ei++;
        if (!effects[i] || !deps || deps.some((d, idx) => d !== effects[i].deps?.[idx])) {
          effects[i] = { deps };
          fn();
        }
      },
      useRef: (init: unknown) => ({ current: init }),
      useContext: (ctx: React.Context<unknown>) =>
        (ctx as unknown as { _currentValue?: unknown })._currentValue ?? null,
      useCallback: <F extends (...args: never[]) => unknown>(cb: F) => cb,
      useMemo: <T,>(cb: () => T) => cb(),
    };
    try {
      return Comp(nextProps);
    } finally {
      internals.H = prev;
    }
  };
  return { render };
}

describe("Task 6: rememberMe Cookie Persistence, signOut 2FA Cleanup & Login/2FA UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParamsGet.mockReturnValue(null);
    mockUseSession.mockReturnValue({ data: null, status: "unauthenticated", update: vi.fn().mockResolvedValue(null) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 })));
  });

  it("strips Max-Age/Expires from session cookies when rememberMe=false and clears OAUTH_2FA_COOKIE on signout", async () => {
    mockNextAuthHandler.mockImplementationOnce(async (req: NextRequest) => {
      expect(await req.text()).toContain("rememberMe=false");
      const headers = new Headers();
      headers.append("set-cookie", "next-auth.session-token=tok123; Path=/; Max-Age=2592000; Expires=Fri, 02 Jan 2027 00:00:00 GMT; HttpOnly; SameSite=Lax");
      headers.append("set-cookie", "__Secure-next-auth.session-token=tok123; Path=/; Max-Age=2592000; Expires=Fri, 02 Jan 2027 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax");
      return new Response(JSON.stringify({ url: "/dashboard" }), { status: 200, headers });
    });

    const credReq = new NextRequest("http://localhost:3000/api/auth/callback/credentials", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=a%40b.com&password=secret&rememberMe=false",
    });
    const credRes = await nextAuthPost(credReq, { params: Promise.resolve({ nextauth: ["callback", "credentials"] }) });
    const credCookies = credRes.headers.getSetCookie();
    expect(credCookies.some((c) => c.startsWith("next-auth.session-token=tok123"))).toBe(true);
    for (const c of credCookies) {
      expect(c.toLowerCase()).not.toContain("max-age=");
      expect(c.toLowerCase()).not.toContain("expires=");
    }

    mockNextAuthHandler.mockImplementationOnce(async () => {
      const headers = new Headers();
      headers.append("set-cookie", "next-auth.session-token=tok999; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax");
      return new Response(JSON.stringify({ url: "/dashboard" }), { status: 200, headers });
    });
    const rememberReq = new NextRequest("http://localhost:3000/api/auth/callback/credentials", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=a%40b.com&password=secret&rememberMe=true",
    });
    const rememberRes = await nextAuthPost(rememberReq, { params: Promise.resolve({ nextauth: ["callback", "credentials"] }) });
    expect(rememberRes.headers.getSetCookie()[0]).toContain("Max-Age=2592000");

    mockNextAuthHandler.mockResolvedValueOnce(new Response(JSON.stringify({ url: "/login" }), { status: 200 }));
    const signoutReq = new NextRequest("http://localhost:3000/api/auth/signout", { method: "POST" });
    const signoutRes = await nextAuthPost(signoutReq, { params: Promise.resolve({ nextauth: ["signout"] }) });
    expect(signoutRes.headers.getSetCookie().some((c) => c.startsWith(`${OAUTH_2FA_COOKIE}=;`) && c.includes("Max-Age=0"))).toBe(true);

    const sessionCtx = { params: Promise.resolve({ nextauth: ["session"] }) };
    const mkSessionRes = () => new Response(JSON.stringify({ user: { id: "u1" } }), { status: 200, headers: { "set-cookie": "next-auth.session-token=refreshed; Path=/; Max-Age=2592000; Expires=Fri, 02 Jan 2027 00:00:00 GMT; HttpOnly; SameSite=Lax" } });
    mockGetToken.mockResolvedValueOnce({ id: "u1", rememberMe: false }).mockResolvedValueOnce({ id: "u1", rememberMe: false });
    mockNextAuthHandler.mockImplementationOnce(async () => mkSessionRes()).mockImplementationOnce(async () => mkSessionRes());
    for (const [fn, method] of [[nextAuthGet, "GET"], [nextAuthPost, "POST"]] as const) {
      const res = await fn(new NextRequest("http://localhost:3000/api/auth/session", { method }), sessionCtx);
      const cookie = res.headers.getSetCookie()[0].toLowerCase();
      expect(cookie).toContain("next-auth.session-token=refreshed");
      expect(cookie).not.toContain("max-age=");
      expect(cookie).not.toContain("expires=");
    }
    mockGetToken.mockResolvedValueOnce({ id: "u1", rememberMe: true }).mockResolvedValueOnce({ id: "u1", rememberMe: true });
    mockNextAuthHandler.mockImplementationOnce(async () => mkSessionRes()).mockImplementationOnce(async () => mkSessionRes());
    for (const [fn, method] of [[nextAuthGet, "GET"], [nextAuthPost, "POST"]] as const) {
      const res = await fn(new NextRequest("http://localhost:3000/api/auth/session", { method }), sessionCtx);
      expect(res.headers.getSetCookie()[0]).toContain("Max-Age=2592000");
    }
  });

  it("calls DELETE /api/auth/verify-oauth-2fa before signOut in UserNavMenu", async () => {
    const order: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      order.push(`fetch:${init?.method}:${url}`);
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }));
    mockSignOut.mockImplementationOnce(async () => { order.push("signOut"); });

    const tree = createHookRunner(UserNavMenu, {
      user: { name: "Ali", username: "ali", email: "ali@example.com" },
      isAdmin: false,
      onClose: vi.fn(),
    }).render();
    const btn = findEl(tree, (el) => el.type === "button" && typeof el.props.onClick === "function");
    await (btn!.props.onClick as () => Promise<void>)();
    expect(order).toEqual(["fetch:DELETE:/api/auth/verify-oauth-2fa", "signOut"]);
  });

  it("LoginForm updates session after login, uses neutral 2FA notice, updates rememberMe label, and avoids ?verify2fa=1 flash", async () => {
    mockSearchParamsGet.mockImplementation((k: string) => (k === "verify2fa" ? "1" : null));
    mockUseSession.mockReturnValue({ data: null, status: "loading", update: vi.fn() });
    const loadingHtml = renderToStaticMarkup(React.createElement(LoginForm));
    expect(loadingHtml).toContain("مرحباً بعودتك");
    expect(loadingHtml).not.toContain("التحقق بخطوتين (2FA)");
    expect(loadingHtml).toContain("الإبقاء على تسجيل الدخول لمدة 30 يوماً على هذا الجهاز");

    mockUseSession.mockReturnValue({ data: { user: { id: "u1" } }, status: "authenticated", update: vi.fn() });
    expect(renderToStaticMarkup(React.createElement(LoginForm))).toContain("التحقق بخطوتين (2FA)");

    mockSearchParamsGet.mockReturnValue(null);
    const updateSession = vi.fn().mockResolvedValue({});
    mockUseSession.mockReturnValue({ data: null, status: "unauthenticated", update: updateSession });
    mockLoginWithCredentials.mockResolvedValueOnce({ error: "2FA_REQUIRED" });

    const runner = createHookRunner(LoginForm, {});
    let tree = runner.render();
    await (findEl(tree, (el) => el.type === "form")!.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({ preventDefault: vi.fn() });
    tree = runner.render();
    const after2faHtml = renderToStaticMarkup(tree);
    expect(after2faHtml).toContain('role="status"');
    expect(after2faHtml).not.toContain('role="alert"');

    mockLoginWithCredentials.mockResolvedValueOnce({ error: null, ok: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { role: "USER" } }), { status: 200 })));
    await (findEl(tree, (el) => el.type === "form")!.props.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({ preventDefault: vi.fn() });
    expect(updateSession).toHaveBeenCalledTimes(1);
    expect(mockRouterPush).toHaveBeenCalledWith("/dashboard");
  });

  it("renders text input when disabling 2FA for OAuth-only user and returns 2FA-specific error when code empty", async () => {
    const runner = createHookRunner(SecurityTwoFactorCard, {
      isEnabled: true,
      isLoading: false,
      hasPassword: false,
      onStartSetup: vi.fn(),
      onDisable: vi.fn(),
    });
    let tree = runner.render();
    (findEl(tree, (el) => el.type === "button" && typeof el.props.onClick === "function")!.props.onClick as () => void)();
    tree = runner.render();
    expect(findEl(tree, (el) => el.type === "input")?.props.type).toBe("text");

    mockGetServerAuthStatus.mockResolvedValueOnce({ isAuthenticated: true, user: { id: "u_oauth", role: "USER" } });
    mockUserFindUnique.mockResolvedValueOnce({ passwordHash: null });
    mockTwoFactorFindUnique.mockResolvedValueOnce({ isEnabled: true });
    const req = new NextRequest("http://localhost:3000/api/settings/security/2fa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "disable", password: "" }),
    });
    const res = await security2faPost(req);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("رمز التحقق الثنائي مطلوب للتعطيل");

    mockGetServerAuthStatus.mockResolvedValueOnce({ isAuthenticated: true, user: { id: "u_oauth", role: "USER" } });
    mockTwoFactorFindUnique.mockResolvedValueOnce({ isEnabled: true, verifiedAt: null });
    mockUserFindUnique.mockResolvedValueOnce({ passwordHash: null });
    expect((await (await security2faGet(new NextRequest("http://localhost:3000/api/settings/security/2fa"))).json()).data.hasPassword).toBe(false);
  });
});
