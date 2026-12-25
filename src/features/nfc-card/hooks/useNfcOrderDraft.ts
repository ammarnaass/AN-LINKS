"use client";

import { useState } from "react";
import type { NfcCarrier } from "../types/nfc-orders.types";

/** Holds the editable form fields for the two-step NFC order modal. */
export function useNfcOrderDraft() {
  const [step, setStep] = useState<1 | 2>(1);
  const [quantity, setQuantity] = useState(1);
  const [couponCode, setCouponCode] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [country, setCountry] = useState("SA");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [carrier, setCarrier] = useState<NfcCarrier>("SMSA");

  return {
    step, setStep,
    quantity, setQuantity,
    couponCode, setCouponCode,
    orderNotes, setOrderNotes,
    recipientName, setRecipientName,
    phoneNumber, setPhoneNumber,
    country, setCountry,
    city, setCity,
    district, setDistrict,
    streetAddress, setStreetAddress,
    postalCode, setPostalCode,
    carrier, setCarrier,
  };
}

export type NfcOrderDraftState = ReturnType<typeof useNfcOrderDraft>;
