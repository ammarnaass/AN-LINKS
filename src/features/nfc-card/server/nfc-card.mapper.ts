import QRCode from "qrcode";
import { prisma } from "@/shared/db";
import {
  NFC_CARD_MATERIALS,
  NFC_CARD_PATTERNS,
  NFC_CARD_SHAPES,
  NfcCardConfigDTO,
  NfcCardMaterial,
  NfcCardOrientation,
  NfcCardPattern,
  NfcCardShape,
  NfcTargetMode,
} from "../types/nfc.types";
import { getNfcAppOrigin } from "./nfc-scan.service";
import { resolveNfcDesignConfig } from "../utils/nfc-design-config.schema";

export const VALID_NFC_MATERIALS = new Set<string>(NFC_CARD_MATERIALS.map((m) => m.key));
export const VALID_NFC_ORIENTATIONS = new Set<string>(["horizontal", "vertical"]);
export const VALID_NFC_SHAPES = new Set<string>(NFC_CARD_SHAPES.map((s) => s.key));
export const VALID_NFC_PATTERNS = new Set<string>(NFC_CARD_PATTERNS.map((p) => p.key));
export const VALID_NFC_MODES = new Set<string>(["BIO_PAGE", "DIRECT_URL", "VCARD"]);

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function assertOptionalString(value: unknown, fieldName: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new Error(`نوع الحقل (${fieldName}) غير صالح`);
  }
  return value;
}

async function generateQrAssets(targetUrl: string, fg: string, bg: string) {
  const [qrSvgMarkup, qrPngDataUrl] = await Promise.all([
    QRCode.toString(targetUrl, {
      type: "svg",
      margin: 1,
      width: 240,
      color: { dark: fg, light: bg },
      errorCorrectionLevel: "Q",
    }),
    QRCode.toDataURL(targetUrl, {
      margin: 2,
      width: 512,
      color: { dark: fg, light: bg },
      errorCorrectionLevel: "Q",
    }),
  ]);
  return { qrSvgMarkup, qrPngDataUrl };
}

/** Maps a Prisma NfcCard row to its DTO including rendered SVG/PNG QR assets. */
export async function toNfcCardDto(
  row: Awaited<ReturnType<typeof prisma.nfcCard.upsert>>,
  username: string,
  avatarUrl: string | null,
  canonicalDomain?: string
): Promise<NfcCardConfigDTO> {
  const origin = getNfcAppOrigin(undefined, canonicalDomain);
  const nfcTapUrl = `${origin}/nfc/${row.cardCode}`;
  const qrScanUrl = `${origin}/nfc/${row.cardCode}?src=qr`;
  const { qrSvgMarkup, qrPngDataUrl } = await generateQrAssets(
    qrScanUrl,
    row.qrForeground,
    row.qrBackground
  );

  const material = (VALID_NFC_MATERIALS.has(row.material) ? row.material : "matte_black") as NfcCardMaterial;
  const orientation = (VALID_NFC_ORIENTATIONS.has(row.orientation)
    ? row.orientation
    : "horizontal") as NfcCardOrientation;
  const cardShape = (VALID_NFC_SHAPES.has(row.cardShape) ? row.cardShape : "rounded") as NfcCardShape;
  const cardPattern = (VALID_NFC_PATTERNS.has(row.cardPattern) ? row.cardPattern : "glow") as NfcCardPattern;
  const designConfig = resolveNfcDesignConfig(
    (row as { designConfig?: unknown }).designConfig,
    {
      material,
      customBgColor: row.customBgColor,
      customTextColor: row.customTextColor,
      cardPattern,
    }
  );

  return {
    id: row.id,
    cardCode: row.cardCode,
    nfcTapUrl,
    qrScanUrl,
    username,
    avatarUrl,
    isEnabled: row.isEnabled,
    cardTitle: row.cardTitle,
    cardSubtitle: row.cardSubtitle || "",
    material,
    orientation,
    accentColor: row.accentColor,
    customBgColor: row.customBgColor || "#111827",
    customTextColor: row.customTextColor || "#ffffff",
    cardShape,
    cardPattern,
    showAvatar: row.showAvatar,
    showNfcIcon: row.showNfcIcon,
    showQrOnBack: row.showQrOnBack,
    showBarcodeOnBack: row.showBarcodeOnBack,
    targetMode: (VALID_NFC_MODES.has(row.targetMode) ? row.targetMode : "BIO_PAGE") as NfcTargetMode,
    customTargetUrl: row.customTargetUrl || "",
    vcardPhone: row.vcardPhone || "",
    vcardEmail: row.vcardEmail || "",
    vcardCompany: row.vcardCompany || "",
    qrForeground: row.qrForeground,
    qrBackground: row.qrBackground,
    barcodeValue: row.barcodeValue,
    tapCount: row.tapCount,
    qrScanCount: row.qrScanCount,
    lastTappedAt: row.lastTappedAt ? row.lastTappedAt.toISOString() : null,
    qrSvgMarkup,
    qrPngDataUrl,
    designConfig,
  };
}
