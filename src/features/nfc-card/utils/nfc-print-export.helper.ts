import { NfcCardConfigDTO } from "../types/nfc.types";
import { PrintSide } from "../types/nfc-print.types";
import {
  exportNfcCardToHighResPng,
  exportNfcCardToSvg,
  type CorsImageBlobFetcher,
} from "./nfc-canvas-export.utils";

interface ExportCardFacesParams {
  card: NfcCardConfigDTO;
  side: PrintSide;
  format: "png" | "svg";
  includeBleed: boolean;
  includeCropMarks: boolean;
  fetchImageBlob?: CorsImageBlobFetcher;
}

/** Exports front, back, or both faces of an NFC card in high-res PNG or vector SVG format. */
export async function exportNfcCardFaces({
  card,
  side,
  format,
  includeBleed,
  includeCropMarks,
  fetchImageBlob,
}: ExportCardFacesParams): Promise<{ ok: boolean; error?: string }> {
  const opts = { includeBleed, includeCropMarks, fetchImageBlob };
  const exporter = format === "png" ? exportNfcCardToHighResPng : exportNfcCardToSvg;
  const ext = format === "png" ? "-300dpi.png" : ".svg";
  const label = format === "png" ? "PNG" : "SVG";

  if (side === "front" || side === "both") {
    const resFront = await exporter(card, "front", `${card.username}-card-front${ext}`, opts);
    if (!resFront.ok) {
      return { ok: false, error: resFront.error || `تعذر تصدير الوجه الأمامي بصيغة ${label}` };
    }
  }
  if (side === "both") {
    await new Promise((r) => setTimeout(r, 250));
  }
  if (side === "back" || side === "both") {
    const resBack = await exporter(card, "back", `${card.username}-card-back${ext}`, opts);
    if (!resBack.ok) {
      return { ok: false, error: resBack.error || `تعذر تصدير الوجه الخلفي بصيغة ${label}` };
    }
  }
  return { ok: true };
}
