"use client";

import { useEffect, useState } from "react";
import type {
  ConsultationServiceItem,
  ConsultationSlot,
  PublicGatewayOption,
  SlotsLoadedMeta,
} from "@/features/appointments";
import { bookBioConsultation, claimPendingBioBooking } from "../services/bio.client";

export interface BioConfirmedBookingData {
  booking: {
    id: string;
    clientName: string;
    startTime: string | Date;
    meetingType?: string | null;
    meetingLocation?: string | null;
    meetingUrl?: string | null;
    amountPaid?: number;
    currency?: string;
  };
  calendarUrls: { google?: string; outlook?: string; ics?: string };
  manageUrl?: string;
}

/** Manage multi-step booking state, pending payment claim recovery, and booking submission. */
export function useBioBookingFlow(params: {
  username: string;
  creatorTimezone: string;
  isPreview: boolean;
  t: (key: string) => string;
}) {
  const { username, creatorTimezone, isPreview, t } = params;
  const [step, setStep] = useState<"service" | "date_slot" | "client_form" | "confirmed">("service");
  const [selectedService, setSelectedService] = useState<ConsultationServiceItem | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ConsultationSlot | null>(null);
  const [resolvedTimezone, setResolvedTimezone] = useState(creatorTimezone);
  const [gateways, setGateways] = useState<PublicGatewayOption[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedData, setConfirmedData] = useState<BioConfirmedBookingData | null>(null);

  useEffect(() => {
    if (isPreview || typeof window === "undefined") return;
    const ref = (new URLSearchParams(window.location.search).get("booking_paid") || "").trim();
    if (!ref) return;

    let cached: { email?: string; calendarUrls?: BioConfirmedBookingData["calendarUrls"]; manageUrl?: string } | null = null;
    try {
      cached = JSON.parse(window.sessionStorage.getItem(`anlinks_pending_booking_${ref}`) || "null");
    } catch {
      cached = null;
    }

    claimPendingBioBooking(username, ref, cached?.email || "")
      .then(({ data }) => {
        if (!data?.success || data?.pending || !data?.booking) return;
        setConfirmedData({
          booking: data.booking as never,
          calendarUrls: cached?.calendarUrls || {},
          manageUrl: cached?.manageUrl,
        });
        setStep("confirmed");
        window.sessionStorage.removeItem(`anlinks_pending_booking_${ref}`);
      })
      .catch(() => {});
  }, [username, isPreview]);

  const handleSelectService = (service: ConsultationServiceItem) => {
    setSelectedService(service);
    setError(null);
    setStep("date_slot");
  };

  const handleSelectSlot = (slot: ConsultationSlot, meta: SlotsLoadedMeta) => {
    setSelectedSlot(slot);
    setResolvedTimezone(meta.creatorTimezone || creatorTimezone);
    setGateways(meta.gateways || []);
    setError(null);
    setStep("client_form");
  };

  const handleSubmitBooking = async (clientData: {
    clientName: string;
    clientEmail: string;
    clientPhone?: string;
    clientNotes?: string;
    clientTimezone: string;
    gatewayCode?: string;
  }) => {
    if (!selectedService || !selectedSlot) return;
    setError(null);

    if (isPreview) {
      setConfirmedData({
        booking: {
          id: "preview-booking",
          clientName: clientData.clientName,
          startTime: selectedSlot.startDateTime,
          meetingType: selectedService.meetingType || "ONLINE",
          meetingUrl: "https://meet.jit.si/ANLinks-Preview",
        },
        calendarUrls: { google: "#", outlook: "#", ics: "#" },
      });
      setStep("confirmed");
      return;
    }

    try {
      setIsSubmitting(true);
      const { ok, data } = await bookBioConsultation(username, {
        serviceId: selectedService.id,
        startTime: new Date(selectedSlot.startDateTime).toISOString(),
        clientName: clientData.clientName,
        clientEmail: clientData.clientEmail,
        clientPhone: clientData.clientPhone,
        clientNotes: clientData.clientNotes,
        clientTimezone: clientData.clientTimezone,
        gatewayCode: clientData.gatewayCode,
      });
      if (!ok || !data.success) {
        setError(data.error || t("bio.bookingFailed"));
        return;
      }
      if (data.pending && data.checkoutUrl && typeof window !== "undefined") {
        if (data.claimRef) {
          try {
            window.sessionStorage.setItem(
              `anlinks_pending_booking_${data.claimRef}`,
              JSON.stringify({
                email: clientData.clientEmail.trim().toLowerCase(),
                calendarUrls: data.calendarUrls,
                manageUrl: data.manageUrl,
              })
            );
          } catch {}
        }
        window.location.href = data.checkoutUrl;
        return;
      }
      setConfirmedData({ booking: data.booking as never, calendarUrls: data.calendarUrls || {}, manageUrl: data.manageUrl });
      setStep("confirmed");
    } catch {
      setError(t("bio.bookingError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep("service");
    setSelectedService(null);
    setSelectedSlot(null);
    setConfirmedData(null);
    setError(null);
  };

  return {
    step, setStep, selectedService, selectedSlot, resolvedTimezone, gateways,
    isSubmitting, error, confirmedData, handleSelectService, handleSelectSlot, handleSubmitBooking, handleReset,
  };
}
