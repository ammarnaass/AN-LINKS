import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  createDigitalVaultPresignedUpload,
  uploadDigitalVaultFile,
  validateDigitalAssetFile,
} from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "vault_upload",
    { maxAttempts: 15, windowMs: 10 * 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = (await req.json().catch(() => null)) as {
        mode?: string;
        fileName?: string;
        mimeType?: string;
        size?: number;
      } | null;
      if (body?.mode !== "presign" || !body.fileName) {
        return NextResponse.json({ success: false, error: t.vaultBadData }, { status: 400 });
      }
      const presigned = createDigitalVaultPresignedUpload({
        creatorId: session.user.id,
        originalName: body.fileName,
        mimeType: body.mimeType || "application/octet-stream",
        byteLength: Number(body.size || 0),
      });
      if (!presigned) {
        return NextResponse.json({ success: false, mode: "direct_required", error: t.vaultCloudUnconfigured }, { status: 409 });
      }
      return NextResponse.json({ success: true, mode: "presign", ...presigned });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: t.vaultPickFile }, { status: 400 });
    }

    const mimeType = file.type || "application/octet-stream";
    const preCheck = validateDigitalAssetFile(mimeType, file.size);
    if (!preCheck.valid) {
      return NextResponse.json({ success: false, error: preCheck.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadDigitalVaultFile({
      creatorId: session.user.id,
      buffer,
      originalName: file.name || "digital-asset",
      mimeType,
    });

    return NextResponse.json({ success: true, mode: "direct", ...uploaded });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.vaultUploadErr, 400, "Products vault upload error", resolveApiLocale(req));
  }
}
