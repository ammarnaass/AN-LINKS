import { NfcCardConfigDTO } from "../types/nfc.types";
import { resolveCardSurfaceTokens } from "./nfc-surface-style.utils";
import {
  buildNfcCardVectorSvg,
  getPrintExportPixelDimensions,
  type NfcExportOptions,
} from "./nfc-svg-builder.utils";

export { buildNfcCardVectorSvg, getPrintExportPixelDimensions, type NfcExportOptions };

export type CorsImageBlobFetcher = (url: string, signal: AbortSignal) => Promise<Blob | null>;

export interface NfcCanvasExportOptions extends NfcExportOptions {
  fetchImageBlob?: CorsImageBlobFetcher;
}

export interface NfcExportResult {
  ok: boolean;
  error?: string;
}

export function downloadBlob(content: string | Blob, filename: string, mimeType: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function triggerCardPrint() {
  window.print();
}

async function loadImageForCanvas(
  url: string,
  fetchImageBlob?: CorsImageBlobFetcher
): Promise<{ dataUrl: string | null; img: HTMLImageElement | null }> {
  if (!url || !fetchImageBlob) return { dataUrl: null, img: null };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const blob = await fetchImageBlob(url, controller.signal);
    clearTimeout(timer);
    if (!blob) return { dataUrl: null, img: null };
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (!dataUrl) return { dataUrl: null, img: null };
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = dataUrl;
    });
    return { dataUrl, img };
  } catch {
    return { dataUrl: null, img: null };
  }
}

/**
 * Exports exact 300 DPI PNG via Canvas 2D using pure SVG rendering with pre-embedded Base64 avatar (zero CORS taint).
 */
export async function exportNfcCardToHighResPng(
  card: NfcCardConfigDTO,
  side: "front" | "back",
  filename: string,
  options: NfcCanvasExportOptions = {}
): Promise<NfcExportResult> {
  try {
    const dims = getPrintExportPixelDimensions(card.orientation, options);
    const activePhotoUrl = resolveCardSurfaceTokens(card).resolvedPhotoUrl;
    const avatarAsset =
      side === "front" && card.showAvatar && activePhotoUrl
        ? await loadImageForCanvas(activePhotoUrl, options.fetchImageBlob)
        : { dataUrl: null, img: null };

    const svgXml = await buildNfcCardVectorSvg(card, side, {
      ...options,
      embeddedAvatarDataUrl: avatarAsset.dataUrl,
    });

    const canvas = document.createElement("canvas");
    canvas.width = dims.totalW;
    canvas.height = dims.totalH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { ok: false, error: "تعذر تهيئة محرك الرسم (Canvas) في المتصفح" };
    }

    const svgBlob = new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    return await new Promise<NfcExportResult>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          ctx.drawImage(img, 0, 0, dims.totalW, dims.totalH);
          URL.revokeObjectURL(url);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve({ ok: false, error: "تعذر إنشاء ملف PNG" });
                return;
              }
              downloadBlob(blob, filename, "image/png");
              resolve({ ok: true });
            },
            "image/png",
            1.0
          );
        } catch (err) {
          URL.revokeObjectURL(url);
          resolve({
            ok: false,
            error: err instanceof Error ? err.message : "فشل تحويل البطاقة إلى صورة PNG",
          });
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve({ ok: false, error: "تعذر تصيير التصميم المتجهي إلى PNG" });
      };
      img.src = url;
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء التصدير",
    };
  }
}

export async function exportNfcCardToSvg(
  card: NfcCardConfigDTO,
  side: "front" | "back",
  filename: string,
  options: NfcCanvasExportOptions = {}
): Promise<NfcExportResult> {
  try {
    const activePhotoUrl = resolveCardSurfaceTokens(card).resolvedPhotoUrl;
    const avatarAsset =
      side === "front" && card.showAvatar && activePhotoUrl
        ? await loadImageForCanvas(activePhotoUrl, options.fetchImageBlob)
        : { dataUrl: null, img: null };

    const svgString = await buildNfcCardVectorSvg(card, side, {
      ...options,
      embeddedAvatarDataUrl: avatarAsset.dataUrl,
    });
    downloadBlob(svgString, filename, "image/svg+xml;charset=utf-8");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "تعذر تصدير ملف SVG المتجهي",
    };
  }
}
