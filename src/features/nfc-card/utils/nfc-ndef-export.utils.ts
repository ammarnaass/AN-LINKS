import type { NfcOrderDTO } from "../types/nfc-orders.types";

export interface NfcNdefExportPayload {
  orderId: string;
  recipientName: string;
  quantity: number;
  material: string;
  cardCode: string;
  barcodeValue: string;
  programmedUrl: string;
  qrScanUrl: string;
  carrier: string;
  orderNotes: string | null;
}

/** Builds a deterministic NFC encoding payload directly from the locked order snapshot. */
export function buildNfcNdefExportPayload(order: NfcOrderDTO): NfcNdefExportPayload {
  const snap = order.designSnapshot;
  return {
    orderId: order.id,
    recipientName: order.recipientName,
    quantity: order.quantity ?? 1,
    material: snap?.material ?? "matte_black",
    cardCode: snap?.cardCode ?? "",
    barcodeValue: snap?.barcodeValue ?? "",
    programmedUrl: order.programmedUrl ?? snap?.nfcTapUrl ?? "",
    qrScanUrl: snap?.qrScanUrl ?? "",
    carrier: String(order.carrier),
    orderNotes: order.orderNotes ?? null,
  };
}
