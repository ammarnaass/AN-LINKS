import QRCode from "qrcode";
import { NfcCardConfigDTO, NfcCardMaterial } from "../types/nfc.types";
import { PRINT_SPECIFICATIONS } from "../types/nfc-print.types";
import { encodeCode128B } from "./code128";

export interface NfcExportOptions {
  includeBleed?: boolean;
  includeCropMarks?: boolean;
}

export interface NfcExportResult {
  ok: boolean;
  error?: string;
}

interface MaterialRenderPalette {
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  text: string;
  muted: string;
  border: string;
}

const MATERIAL_PALETTES: Record<NfcCardMaterial, MaterialRenderPalette> = {
  matte_black: {
    gradStart: "#18181b",
    gradMid: "#0a0a0a",
    gradEnd: "#000000",
    text: "#ffffff",
    muted: "#a1a1aa",
    border: "rgba(255,255,255,0.16)",
  },
  brushed_metal: {
    gradStart: "#334155",
    gradMid: "#1e293b",
    gradEnd: "#020617",
    text: "#f8fafc",
    muted: "#cbd5e1",
    border: "rgba(148,163,184,0.3)",
  },
  emerald_glass: {
    gradStart: "#022c22",
    gradMid: "#042f2e",
    gradEnd: "#020617",
    text: "#ecfdf5",
    muted: "rgba(167,243,208,0.78)",
    border: "rgba(52,211,153,0.3)",
  },
  pearl_minimal: {
    gradStart: "#fafaf9",
    gradMid: "#ffffff",
    gradEnd: "#f1f5f9",
    text: "#0f172a",
    muted: "#475569",
    border: "#cbd5e1",
  },
  royal_gold: {
    gradStart: "#451a03",
    gradMid: "#1c1917",
    gradEnd: "#0a0a0a",
    text: "#fffbeb",
    muted: "rgba(253,230,138,0.82)",
    border: "rgba(251,191,36,0.4)",
  },
  custom: {
    gradStart: "#111827",
    gradMid: "#111827",
    gradEnd: "#111827",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.75)",
    border: "rgba(255,255,255,0.2)",
  },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getMaterialPalette(card: NfcCardConfigDTO): MaterialRenderPalette {
  if (card.material === "custom") {
    return {
      gradStart: card.customBgColor || "#111827",
      gradMid: card.customBgColor || "#111827",
      gradEnd: card.customBgColor || "#111827",
      text: card.customTextColor || "#ffffff",
      muted: card.customTextColor || "#e2e8f0",
      border: "rgba(255,255,255,0.2)",
    };
  }
  return MATERIAL_PALETTES[card.material] || MATERIAL_PALETTES.matte_black;
}

export function getPrintExportPixelDimensions(
  orientation: "horizontal" | "vertical",
  options: NfcExportOptions = {}
) {
  const isVertical = orientation === "vertical";
  const trimW = isVertical ? PRINT_SPECIFICATIONS.heightPx300Dpi : PRINT_SPECIFICATIONS.widthPx300Dpi;
  const trimH = isVertical ? PRINT_SPECIFICATIONS.widthPx300Dpi : PRINT_SPECIFICATIONS.heightPx300Dpi;

  const targetBleedW = isVertical
    ? PRINT_SPECIFICATIONS.bleedHeightPx300Dpi
    : PRINT_SPECIFICATIONS.bleedWidthPx300Dpi;
  const targetBleedH = isVertical
    ? PRINT_SPECIFICATIONS.bleedWidthPx300Dpi
    : PRINT_SPECIFICATIONS.bleedHeightPx300Dpi;

  const artW = options.includeBleed ? targetBleedW : trimW;
  const artH = options.includeBleed ? targetBleedH : trimH;
  const bleedX = (artW - trimW) / 2;
  const bleedY = (artH - trimH) / 2;
  const cropMargin = options.includeCropMarks ? 28 : 0;

  return {
    trimW,
    trimH,
    bleedX,
    bleedY,
    artW,
    artH,
    cropMargin,
    totalW: artW + cropMargin * 2,
    totalH: artH + cropMargin * 2,
    trimX: cropMargin + bleedX,
    trimY: cropMargin + bleedY,
  };
}

function resolveDisplayDomain(card: NfcCardConfigDTO): string {
  try {
    const u = new URL(card.nfcTapUrl);
    return `${u.host}/${card.username}`;
  } catch {
    return `anlinks.dev/${card.username}`;
  }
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

/**
 * Generates a pure vector SVG (zero <foreignObject>) ready for print RIP tools & CorelDRAW/Illustrator.
 */
export async function buildNfcCardVectorSvg(
  card: NfcCardConfigDTO,
  side: "front" | "back",
  options: NfcExportOptions & { embeddedAvatarDataUrl?: string | null } = {}
): Promise<string> {
  const isVertical = card.orientation === "vertical";
  const dims = getPrintExportPixelDimensions(card.orientation, options);
  const palette = getMaterialPalette(card);
  const accent = card.accentColor || "#4edea3";
  const safeTitle = escapeXml((card.cardTitle || card.username).slice(0, 48));
  const safeSubtitle = escapeXml((card.cardSubtitle || "").slice(0, 80));
  const safeDomain = escapeXml(resolveDisplayDomain(card));
  const safeCode = escapeXml(card.cardCode);
  const safeUsername = escapeXml(`@${card.username}`);
  const initialLetter = escapeXml((card.cardTitle || card.username || "A").slice(0, 1).toUpperCase());

  const { trimW, trimH, artW, artH, cropMargin, totalW, totalH, trimX, trimY } = dims;
  const artX = cropMargin;
  const artY = cropMargin;

  let patternSvg = "";
  if (card.cardPattern === "grid") {
    patternSvg = `<defs><pattern id="gridPat" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M 44 0 L 0 0 0 44" fill="none" stroke="${escapeXml(accent)}" stroke-opacity="0.22" stroke-width="1.5"/></pattern></defs><rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="url(#gridPat)" />`;
  } else if (card.cardPattern === "waves") {
    const waveY1 = Math.round(trimY + trimH * 0.68);
    const waveY2 = Math.round(trimY + trimH * 0.82);
    patternSvg = `<path d="M ${artX} ${waveY1} Q ${artX + artW * 0.28} ${waveY1 - 95} ${artX + artW * 0.55} ${waveY1 - 10} T ${artX + artW} ${waveY1 - 40} L ${artX + artW} ${artY + artH} L ${artX} ${artY + artH} Z" fill="${escapeXml(accent)}" fill-opacity="0.18"/><path d="M ${artX} ${waveY2} Q ${artX + artW * 0.35} ${waveY2 - 65} ${artX + artW * 0.65} ${waveY2 - 12} T ${artX + artW} ${waveY2 - 28} L ${artX + artW} ${artY + artH} L ${artX} ${artY + artH} Z" fill="${escapeXml(accent)}" fill-opacity="0.12"/>`;
  } else if (card.cardPattern === "glow") {
    patternSvg = `<defs><radialGradient id="glowGrad" cx="0.15" cy="0.15" r="0.45"><stop offset="0%" stop-color="${escapeXml(accent)}" stop-opacity="0.28"/><stop offset="100%" stop-color="${escapeXml(accent)}" stop-opacity="0"/></radialGradient></defs><rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="url(#glowGrad)" />`;
  }

  let bodySvg = "";
  if (side === "front") {
    const pad = 54;
    const chipSvg =
      card.cardPattern === "chip"
        ? `<rect x="${trimX + trimW - pad - 76}" y="${trimY + pad - 4}" width="72" height="52" rx="10" fill="url(#chipGrad)" stroke="#b45309" stroke-width="1.5"/>`
        : "";
    const chipDefs =
      card.cardPattern === "chip"
        ? `<defs><linearGradient id="chipGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>`
        : "";
    const nfcCx = card.cardPattern === "chip" ? trimX + trimW - pad - 110 : trimX + trimW - pad - 24;
    const nfcCy = trimY + pad + 20;
    const nfcIconSvg = card.showNfcIcon
      ? `<g stroke="${escapeXml(accent)}" stroke-width="3.2" fill="none" stroke-linecap="round" opacity="0.88"><path d="M ${nfcCx - 6} ${nfcCy - 8} a 12 12 0 0 1 0 16"/><path d="M ${nfcCx + 2} ${nfcCy - 14} a 20 20 0 0 1 0 28"/><path d="M ${nfcCx + 10} ${nfcCy - 20} a 28 28 0 0 1 0 40"/></g>`
      : "";

    const avatarSize = 124;
    const avatarX = isVertical ? Math.round(trimX + (trimW - avatarSize) / 2) : trimX + trimW - pad - avatarSize;
    const avatarY = isVertical ? Math.round(trimY + trimH * 0.28) : Math.round(trimY + (trimH - avatarSize) / 2);

    let avatarSvg = "";
    if (card.showAvatar) {
      if (options.embeddedAvatarDataUrl) {
        avatarSvg = `<defs><clipPath id="avClip"><rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28"/></clipPath></defs><image href="${escapeXml(options.embeddedAvatarDataUrl)}" x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/><rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28" fill="none" stroke="${escapeXml(accent)}" stroke-width="4"/>`;
      } else {
        avatarSvg = `<rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28" fill="rgba(255,255,255,0.1)" stroke="${escapeXml(accent)}" stroke-width="4"/><text x="${avatarX + avatarSize / 2}" y="${avatarY + avatarSize / 2 + 12}" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="44" font-weight="900" fill="${escapeXml(palette.text)}">${initialLetter}</text>`;
      }
    }

    const textX = isVertical
      ? Math.round(trimX + trimW / 2)
      : card.showAvatar
        ? trimX + trimW - pad - avatarSize - 32
        : trimX + trimW - pad;
    const textAnchor = isVertical ? "middle" : "end";
    const titleY = isVertical
      ? (card.showAvatar ? avatarY + avatarSize + 62 : Math.round(trimY + trimH * 0.48))
      : Math.round(trimY + trimH / 2 - 4);
    const subtitleY = titleY + 42;

    bodySvg = `
      ${chipDefs}
      <circle cx="${trimX + pad + 10}" cy="${trimY + pad + 12}" r="10" fill="${escapeXml(accent)}"/>
      <text x="${trimX + pad + 32}" y="${trimY + pad + 20}" font-family="Cairo, Arial, sans-serif" font-size="24" font-weight="900" letter-spacing="3" fill="${escapeXml(palette.text)}">AN LINKS</text>
      ${chipSvg}
      ${nfcIconSvg}
      ${avatarSvg}
      <text x="${textX}" y="${titleY}" text-anchor="${textAnchor}" font-family="Cairo, Arial, sans-serif" font-size="${isVertical ? 36 : 40}" font-weight="900" fill="${escapeXml(palette.text)}">${safeTitle}</text>
      ${safeSubtitle ? `<text x="${textX}" y="${subtitleY}" text-anchor="${textAnchor}" font-family="Cairo, Arial, sans-serif" font-size="24" font-weight="600" fill="${escapeXml(palette.muted)}">${safeSubtitle}</text>` : ""}
      <text x="${trimX + pad}" y="${trimY + trimH - pad}" font-family="monospace" font-size="22" font-weight="600" fill="${escapeXml(palette.muted)}">${safeDomain}</text>
    `;
  } else {
    const pad = 54;
    let qrVector = "";
    if (card.showQrOnBack) {
      const qrRaw = await QRCode.toString(card.qrScanUrl, {
        type: "svg",
        margin: 1,
        width: 240,
        color: { dark: card.qrForeground || "#0f172a", light: card.qrBackground || "#ffffff" },
        errorCorrectionLevel: "Q",
      });
      const qrInnerMatch = qrRaw.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/i);
      const qrViewBox = qrInnerMatch ? qrInnerMatch[1] : "0 0 240 240";
      const qrInner = qrInnerMatch ? qrInnerMatch[2] : "";
      const qrBoxSize = isVertical ? 260 : 250;
      const qrX = isVertical ? Math.round(trimX + (trimW - qrBoxSize) / 2) : trimX + pad + 20;
      const qrY = isVertical ? Math.round(trimY + trimH * 0.22) : Math.round(trimY + (trimH - qrBoxSize) / 2);

      qrVector = `<rect x="${qrX}" y="${qrY}" width="${qrBoxSize}" height="${qrBoxSize}" rx="20" fill="${escapeXml(card.qrBackground || "#ffffff")}" /><svg x="${qrX + 14}" y="${qrY + 14}" width="${qrBoxSize - 28}" height="${qrBoxSize - 28}" viewBox="${escapeXml(qrViewBox)}">${qrInner}</svg>`;
    }

    let barcodeVector = "";
    if (card.showBarcodeOnBack) {
      const { text: bcText, pattern } = encodeCode128B(
        card.barcodeValue || `AN-${card.username.toUpperCase()}`
      );
      const quietZone = 8;
      const totalUnits = pattern.split("").reduce((s, c) => s + Number(c), 0) + quietZone * 2;
      const bcSvgH = 82;
      let bx = quietZone;
      const bars: string[] = [];
      for (let i = 0; i < pattern.length; i++) {
        const w = Number(pattern[i]);
        if (i % 2 === 0) {
          bars.push(`<rect x="${bx}" y="6" width="${w}" height="52" fill="#0f172a"/>`);
        }
        bx += w;
      }
      const boxW = isVertical ? 460 : 480;
      const boxH = 128;
      const boxX = isVertical
        ? Math.round(trimX + (trimW - boxW) / 2)
        : card.showQrOnBack
          ? trimX + trimW - pad - boxW
          : Math.round(trimX + (trimW - boxW) / 2);
      const boxY = isVertical
        ? (card.showQrOnBack ? Math.round(trimY + trimH * 0.62) : Math.round(trimY + (trimH - boxH) / 2))
        : Math.round(trimY + (trimH - boxH) / 2);

      barcodeVector = `<rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="14" fill="#ffffff"/><svg x="${boxX + 12}" y="${boxY + 10}" width="${boxW - 24}" height="${boxH - 20}" viewBox="0 0 ${totalUnits} ${bcSvgH}">${bars.join("")}<text x="${totalUnits / 2}" y="74" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a" letter-spacing="1.5">${escapeXml(bcText)}</text></svg>`;
    }

    bodySvg = `
      <text x="${trimX + pad}" y="${trimY + pad + 14}" font-family="monospace" font-size="20" font-weight="700" fill="${escapeXml(palette.muted)}">${safeCode}</text>
      <text x="${trimX + trimW - pad}" y="${trimY + pad + 14}" text-anchor="end" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="600" fill="${escapeXml(palette.muted)}">امسح الكود أو قرّب البطاقة</text>
      ${qrVector}
      ${barcodeVector}
      <text x="${trimX + pad}" y="${trimY + trimH - pad}" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="1.5" fill="${escapeXml(palette.muted)}">AN LINKS SMART NFC</text>
      <text x="${trimX + trimW - pad}" y="${trimY + trimH - pad}" text-anchor="end" font-family="monospace" font-size="20" fill="${escapeXml(palette.muted)}">${safeUsername}</text>
    `;
  }

  const cropMarksSvg = options.includeCropMarks
    ? `<g stroke="#000000" stroke-width="1.5">
        <line x1="${trimX}" y1="4" x2="${trimX}" y2="${Math.max(4, trimY - 8)}"/>
        <line x1="4" y1="${trimY}" x2="${Math.max(4, trimX - 8)}" y2="${trimY}"/>
        <line x1="${trimX + trimW}" y1="4" x2="${trimX + trimW}" y2="${Math.max(4, trimY - 8)}"/>
        <line x1="${trimX + trimW + 8}" y1="${trimY}" x2="${totalW - 4}" y2="${trimY}"/>
        <line x1="${trimX}" y1="${trimY + trimH + 8}" x2="${trimX}" y2="${totalH - 4}"/>
        <line x1="4" y1="${trimY + trimH}" x2="${Math.max(4, trimX - 8)}" y2="${trimY + trimH}"/>
        <line x1="${trimX + trimW}" y1="${trimY + trimH + 8}" x2="${trimX + trimW}" y2="${totalH - 4}"/>
        <line x1="${trimX + trimW + 8}" y1="${trimY + trimH}" x2="${totalW - 4}" y2="${trimY + trimH}"/>
      </g>`
    : "";

  const bleedGuideSvg = options.includeBleed
    ? `<rect x="${trimX}" y="${trimY}" width="${trimW}" height="${trimH}" fill="none" stroke="rgba(148,163,184,0.45)" stroke-dasharray="8 6" stroke-width="1.5"/>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    <linearGradient id="cardBgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${escapeXml(palette.gradStart)}"/>
      <stop offset="50%" stop-color="${escapeXml(palette.gradMid)}"/>
      <stop offset="100%" stop-color="${escapeXml(palette.gradEnd)}"/>
    </linearGradient>
    <clipPath id="artClip">
      <rect x="${artX}" y="${artY}" width="${artW}" height="${artH}"/>
    </clipPath>
  </defs>
  ${options.includeCropMarks ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#ffffff"/>` : ""}
  <g clip-path="url(#artClip)">
    <rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="url(#cardBgGrad)"/>
    ${patternSvg}
    <rect x="${artX}" y="${artY + artH - 12}" width="${artW}" height="12" fill="${escapeXml(accent)}"/>
    ${bodySvg}
  </g>
  ${bleedGuideSvg}
  ${cropMarksSvg}
</svg>`;
}

async function loadImageForCanvas(url: string): Promise<{ dataUrl: string | null; img: HTMLImageElement | null }> {
  if (!url) return { dataUrl: null, img: null };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { mode: "cors", signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { dataUrl: null, img: null };
    const blob = await res.blob();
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
  options: NfcExportOptions = {}
): Promise<NfcExportResult> {
  try {
    const dims = getPrintExportPixelDimensions(card.orientation, options);
    const avatarAsset =
      side === "front" && card.showAvatar && card.avatarUrl
        ? await loadImageForCanvas(card.avatarUrl)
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
  options: NfcExportOptions = {}
): Promise<NfcExportResult> {
  try {
    const avatarAsset =
      side === "front" && card.showAvatar && card.avatarUrl
        ? await loadImageForCanvas(card.avatarUrl)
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
