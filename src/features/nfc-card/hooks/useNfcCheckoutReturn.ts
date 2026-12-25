"use client";

import { useEffect, useRef, useState } from "react";

export interface NfcCheckoutBannerState {
  type: "success" | "error";
  text: string;
}

/** Reads order_paid / order_cancelled return params once and exposes a checkout banner + highlight id. */
export function useNfcCheckoutReturn(t: (key: string) => string) {
  const tRef = useRef(t);
  tRef.current = t;
  const [paidOrderId, setPaidOrderId] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<NfcCheckoutBannerState | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paidId = params.get("order_paid");
    if (paidId) {
      setPaidOrderId(paidId);
      setCheckoutBanner({ type: "success", text: tRef.current("dashboard.nfcOrderPaid") });
      params.delete("order_paid");
      clearReturnParam(params);
      setTimeout(() => {
        document.getElementById(`nfc-order-${paidId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 400);
    } else if (params.get("order_cancelled")) {
      setCheckoutBanner({ type: "error", text: tRef.current("dashboard.nfcOrderCancelled") });
      params.delete("order_cancelled");
      clearReturnParam(params);
    }
  }, []);

  return { paidOrderId, checkoutBanner };
}

function clearReturnParam(params: URLSearchParams) {
  const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
  window.history.replaceState({}, "", nextUrl);
}
