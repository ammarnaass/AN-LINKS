import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcDesignConfig, NfcPhotoSize, NfcQrSize } from "../types/nfc-design-config.types";

export interface Cr80Dims {
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
}

export interface Cr80BackLayout {
  pad: number;
  qrBoxSize: number;
  qrX: number;
  qrY: number;
  barcodeW: number;
  barcodeX: number;
  barcodeY: number;
  barcodeHeight: number;
}

const PHOTO_DOM_PX: Record<NfcPhotoSize, number> = { sm: 44, md: 56, lg: 76 };
const QR_DOM_PX: Record<NfcQrSize, number> = { sm: 76, md: 96, lg: 118 };
const QR_SVG_PX: Record<NfcQrSize, number> = { sm: 196, md: 248, lg: 296 };

export function getDomPhotoSizePx(size: NfcPhotoSize): number {
  return PHOTO_DOM_PX[size] ?? 56;
}

export function getDomQrSizePx(size: NfcQrSize): number {
  return QR_DOM_PX[size] ?? 96;
}

export function getSafeBand(dims: Cr80Dims, headerReserve = 56, footerReserve = 44) {
  const pad = 54;
  const innerW = dims.trimW - pad * 2;
  const midTop = dims.trimY + pad + headerReserve;
  const midBottom = dims.trimY + dims.trimH - pad - footerReserve;
  return { pad, innerW, midTop, midBottom, midH: midBottom - midTop, footerY: dims.trimY + dims.trimH - pad };
}

/** Deterministic safe-area back layout solver separating QR and linear barcode cleanly. */
export function solveCr80BackLayout(card: NfcCardConfigDTO, design: NfcDesignConfig, dims: Cr80Dims): Cr80BackLayout {
  const { trimX, trimW } = dims;
  const isVertical = card.orientation === "vertical";
  const { pad, innerW, midTop, midH } = getSafeBand(dims, 48, 44);
  const desiredQr = QR_SVG_PX[design.qrSize] ?? 248;

  if (isVertical) {
    const maxQr = card.showBarcodeOnBack ? Math.min(265, Math.floor(midH * 0.44)) : Math.min(340, midH - 40);
    const qrBoxSize = card.showQrOnBack ? Math.min(desiredQr, maxQr, innerW - 40) : 0;
    const barcodeH = card.showBarcodeOnBack ? 112 : 0;
    const gap = card.showQrOnBack && card.showBarcodeOnBack ? 42 : 0;
    const startY = Math.round(midTop + Math.max(0, (midH - (qrBoxSize + gap + barcodeH)) / 2));
    const barcodeW = Math.min(460, innerW - 20);
    return {
      pad,
      qrBoxSize,
      qrX: Math.round(trimX + (trimW - qrBoxSize) / 2),
      qrY: startY,
      barcodeW,
      barcodeX: Math.round(trimX + (trimW - barcodeW) / 2),
      barcodeY: card.showQrOnBack ? startY + qrBoxSize + gap : startY,
      barcodeHeight: 54,
    };
  }

  const maxQr = card.showBarcodeOnBack ? Math.min(midH - 16, Math.floor(innerW * 0.36)) : Math.min(340, midH - 16);
  const qrBoxSize = card.showQrOnBack ? Math.min(desiredQr, maxQr) : 0;
  const qrX = card.showBarcodeOnBack ? trimX + pad + 12 : Math.round(trimX + (trimW - qrBoxSize) / 2);
  const qrY = Math.round(midTop + (midH - qrBoxSize) / 2);
  const barcodeW = Math.max(260, Math.min(520, card.showQrOnBack ? innerW - qrBoxSize - 44 : Math.min(540, innerW - 40)));

  return {
    pad,
    qrBoxSize,
    qrX,
    qrY,
    barcodeW,
    barcodeX: card.showQrOnBack ? trimX + trimW - pad - barcodeW : Math.round(trimX + (trimW - barcodeW) / 2),
    barcodeY: Math.round(midTop + (midH - 108) / 2),
    barcodeHeight: 54,
  };
}
