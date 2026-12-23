import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getNfcProductConfigState,
  listActiveNfcCurrencyCodes,
  NfcProductConfigError,
  updateNfcProductConfigByAdmin,
} from "@/features/nfc-card/server";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;

  try {
    const [state, activeCurrencies] = await Promise.all([
      getNfcProductConfigState({ strictDb: false }),
      listActiveNfcCurrencyCodes(),
    ]);

    return NextResponse.json({
      success: true,
      config: state.config,
      configVersion: state.configVersion,
      updatedAt: state.updatedAt,
      activeCurrencies,
    });
  } catch (err) {
    console.error("GET /api/admin/nfc-product error:", err);
    return NextResponse.json({ success: false, error: "Failed to load NFC product configuration" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 });
    }
    const rawConfig = body.config ?? body;
    const expectedUpdatedAt =
      typeof body.expectedUpdatedAt === "string" ? body.expectedUpdatedAt : null;

    const saved = await updateNfcProductConfigByAdmin({
      adminUserId: guard.user.id,
      rawConfig,
      expectedUpdatedAt,
    });

    return NextResponse.json({
      success: true,
      config: saved.config,
      configVersion: saved.configVersion,
      updatedAt: saved.updatedAt,
    });
  } catch (err) {
    if (err instanceof NfcProductConfigError) {
      return NextResponse.json({ success: false, error: err.message }, { status: err.status });
    }
    console.error("PUT /api/admin/nfc-product error:", err);
    return NextResponse.json({ success: false, error: "Failed to save NFC product configuration" }, { status: 500 });
  }
}
