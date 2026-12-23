"use client";

import React from "react";
import { Calendar, AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { BookingDateSlotStep, ConsultationServiceItem } from "@/features/appointments";
import { BookingServiceStep } from "./BookingServiceStep";
import { BookingClientForm } from "./BookingClientForm";
import { BookingConfirmationStep } from "./BookingConfirmationStep";
import { useBioBookingFlow } from "../../hooks/useBioBookingFlow";

interface BioBookingCardProps {
  username: string;
  services?: ConsultationServiceItem[];
  creatorTimezone?: string;
  accentColor?: string | null;
  isPreview?: boolean;
  styleMode?: "full" | "compact";
}

export function BioBookingCard({
  username,
  services,
  creatorTimezone = "Asia/Riyadh",
  accentColor = "#4edea3",
  isPreview = false,
  styleMode = "full",
}: BioBookingCardProps) {
  const { t } = useTranslation();
  const {
    step,
    setStep,
    selectedService,
    selectedSlot,
    resolvedTimezone,
    gateways,
    isSubmitting,
    error,
    confirmedData,
    handleSelectService,
    handleSelectSlot,
    handleSubmitBooking,
    handleReset,
  } = useBioBookingFlow({ username, creatorTimezone, isPreview, t });

  if (!services || services.length === 0) return null;
  const effectiveAccent = accentColor || "#4edea3";
  const isCompact = styleMode === "compact";

  return (
    <div className={`w-full my-3 ${isCompact ? "p-3" : "p-4 sm:p-5"} rounded-2xl bg-surface-container/50 border border-outline-variant/30 backdrop-blur-md shadow-lg text-start text-on-surface`}>
      <div className={`flex items-center gap-2 ${isCompact ? "mb-2" : "mb-3"}`}>
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${effectiveAccent}25`, color: effectiveAccent }}
        >
          <Calendar className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-xs sm:text-sm font-black text-on-surface">{t("bio.bookingTitle")}</h3>
          {!isCompact && <p className="text-[11px] text-on-surface-variant">{t("bio.bookingSubtitle")}</p>}
        </div>
      </div>

      {error && (
        <div className="mb-3 p-2.5 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step === "service" && (
        <BookingServiceStep services={services} onSelectService={handleSelectService} accentColor={effectiveAccent} />
      )}

      {step === "date_slot" && selectedService && (
        <BookingDateSlotStep
          username={username}
          service={selectedService}
          creatorTimezone={resolvedTimezone}
          onBack={() => setStep("service")}
          onSelectSlot={handleSelectSlot}
          accentColor={effectiveAccent}
          isPreview={isPreview}
        />
      )}

      {step === "client_form" && selectedService && selectedSlot && (
        <BookingClientForm
          service={selectedService}
          slot={selectedSlot}
          creatorTimezone={resolvedTimezone}
          gateways={gateways}
          onBack={() => setStep("date_slot")}
          onSubmit={handleSubmitBooking}
          isSubmitting={isSubmitting}
          accentColor={effectiveAccent}
          isPreview={isPreview}
        />
      )}

      {step === "confirmed" && confirmedData && (
        <BookingConfirmationStep
          booking={confirmedData.booking}
          calendarUrls={confirmedData.calendarUrls}
          manageUrl={confirmedData.manageUrl}
          creatorTimezone={resolvedTimezone}
          onReset={handleReset}
          accentColor={effectiveAccent}
        />
      )}
    </div>
  );
}
