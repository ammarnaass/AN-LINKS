import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";
import {
  createDigitalVaultPresignedUpload,
  uploadDigitalVaultFile,
  validateDigitalAssetFile,
} from "./digital-vault.service";

type CommerceExtraApiCopy = ReturnType<typeof getCommerceExtraApiCopy>;

export interface VaultUploadOutcome {
  status: number;
  payload: unknown;
}

/** Handle a creator digital vault upload request via S3 presign (JSON) or direct multipart upload. */
export async function processVaultUpload(params: {
  request: Request;
  creatorId: string;
  t: CommerceExtraApiCopy;
}): Promise<VaultUploadOutcome> {
  const { request, creatorId, t } = params;
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as {
      mode?: string;
      fileName?: string;
      mimeType?: string;
      size?: number;
    } | null;
    if (body?.mode !== "presign" || !body.fileName) {
      return { status: 400, payload: { success: false, error: t.vaultBadData } };
    }
    const presigned = createDigitalVaultPresignedUpload({
      creatorId,
      originalName: body.fileName,
      mimeType: body.mimeType || "application/octet-stream",
      byteLength: Number(body.size || 0),
    });
    if (!presigned) {
      return {
        status: 409,
        payload: { success: false, mode: "direct_required", error: t.vaultCloudUnconfigured },
      };
    }
    return { status: 200, payload: { success: true, mode: "presign", ...presigned } };
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return { status: 400, payload: { success: false, error: t.vaultPickFile } };
  }

  const mimeType = file.type || "application/octet-stream";
  const preCheck = validateDigitalAssetFile(mimeType, file.size);
  if (!preCheck.valid) {
    return { status: 400, payload: { success: false, error: preCheck.error } };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const uploaded = await uploadDigitalVaultFile({
    creatorId,
    buffer,
    originalName: file.name || "digital-asset",
    mimeType,
  });
  return { status: 200, payload: { success: true, mode: "direct", ...uploaded } };
}
