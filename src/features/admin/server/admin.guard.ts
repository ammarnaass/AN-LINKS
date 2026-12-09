import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export interface AdminGuardSuccess {
  authorized: true;
  user: {
    id: string;
    username: string;
    role: string;
    email?: string | null;
  };
}

export interface AdminGuardFailure {
  authorized: false;
  response: NextResponse;
}

export type AdminGuardResult = AdminGuardSuccess | AdminGuardFailure;

export async function requireAdminSession(request?: Request | null): Promise<AdminGuardResult> {
  const auth = await getServerAuthStatus();
  const t = getAdminApiCopy(resolveApiLocale(request));

  if (!auth.isAuthenticated || !auth.user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: t.unauthorized },
        { status: 401 }
      ),
    };
  }

  if (!auth.isAdmin || auth.user.role !== "ADMIN") {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: t.forbidden },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true,
    user: auth.user,
  };
}

