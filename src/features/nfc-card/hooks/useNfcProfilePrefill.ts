"use client";

import { useEffect } from "react";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { fetchNfcProfileContact } from "../services/nfc-card.client";

interface UseNfcProfilePrefillParams {
  isOpen: boolean;
  initialReorder?: NfcOrderDTO | null;
  recipientName: string;
  phoneNumber: string;
  setRecipientName: (v: string) => void;
  setPhoneNumber: (v: string) => void;
}

/** Prefills empty recipient contact fields from the signed-in user's profile. */
export function useNfcProfilePrefill({
  isOpen,
  initialReorder,
  recipientName,
  phoneNumber,
  setRecipientName,
  setPhoneNumber,
}: UseNfcProfilePrefillParams) {
  useEffect(() => {
    if (!isOpen || initialReorder) return;
    if (recipientName.trim() && phoneNumber.trim()) return;
    fetchNfcProfileContact()
      .then((res) => {
        const p = res.ok && res.data.success ? res.data.profile : null;
        if (!p) return;
        if (!recipientName.trim() && p.displayName) setRecipientName(p.displayName);
        if (!phoneNumber.trim() && p.phone) setPhoneNumber(p.phone);
      })
      .catch(() => {});
  }, [isOpen, initialReorder, recipientName, phoneNumber]);
}
