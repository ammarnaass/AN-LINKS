import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminCurrencies,
  updateAdminCurrency,
  createAdminCurrency,
  CurrencyMutationError,
} from "@/features/admin/server";
import {
  UpdateCurrencyInput,
  CreateCurrencyInput,
} from "@/features/admin";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const data = await getAdminCurrencies();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return safeApiErrorResponse(error, t.currenciesFetchErr, 500, "Admin currencies GET error");
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body: UpdateCurrencyInput = await request.json();
    if (!body || !body.code) {
      return NextResponse.json(
        { success: false, error: t.currencyCodeReq },
        { status: 400 }
      );
    }

    const updated = await updateAdminCurrency(body.code, body, guard.user.id);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    const status = error instanceof CurrencyMutationError ? error.status : 400;
    const message = error instanceof Error ? error.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body: CreateCurrencyInput = await request.json();
    if (!body || !body.code || !body.nameAr || !body.symbol) {
      return NextResponse.json(
        { success: false, error: t.currencyFieldsReq },
        { status: 400 }
      );
    }

    const created = await createAdminCurrency(body, guard.user.id);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    const status = error instanceof CurrencyMutationError ? error.status : 400;
    const message = error instanceof Error ? error.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
