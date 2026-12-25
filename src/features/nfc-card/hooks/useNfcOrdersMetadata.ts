"use client";

import { useEffect, useState } from "react";
import { fetchNfcCardOrders } from "../services/nfc-card.client";
import type { NfcCarrierOption, NfcShippingCountryOption } from "../types/nfc-orders.types";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";

/** Loads product pricing/ordering metadata from the NFC orders endpoint. */
export function useNfcOrdersMetadata() {
  const [baseCardPrice, setBaseCardPrice] = useState<number | null>(null);
  const [referenceCurrency, setReferenceCurrency] = useState<string>("SAR");
  const [productConfig, setProductConfig] = useState<NfcProductConfig | null>(null);
  const [carrierOptions, setCarrierOptions] = useState<NfcCarrierOption[]>([]);
  const [shippingCountries, setShippingCountries] = useState<NfcShippingCountryOption[]>([]);

  useEffect(() => {
    let active = true;
    fetchNfcCardOrders()
      .catch(() => null)
      .then((res) => {
        const ordersRes = res?.ok ? res.data : null;
        if (!active || !ordersRes?.success) return;
        if (typeof ordersRes.baseCardPrice === "number") setBaseCardPrice(ordersRes.baseCardPrice);
        if (typeof ordersRes.referenceCurrency === "string" && ordersRes.referenceCurrency) {
          setReferenceCurrency(ordersRes.referenceCurrency);
        }
        if (ordersRes.productConfig) setProductConfig(ordersRes.productConfig);
        if (Array.isArray(ordersRes.carrierOptions)) {
          setCarrierOptions(ordersRes.carrierOptions as NfcCarrierOption[]);
        }
        if (Array.isArray(ordersRes.shippingCountries)) {
          setShippingCountries(ordersRes.shippingCountries);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { baseCardPrice, referenceCurrency, productConfig, carrierOptions, shippingCountries };
}
