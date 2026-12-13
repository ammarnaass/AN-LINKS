"use client";

import React from "react";
import { Mail, MessageSquare, Phone, User } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface BookingClientFieldsProps {
  clientName: string;
  onNameChange: (v: string) => void;
  clientEmail: string;
  onEmailChange: (v: string) => void;
  clientPhone: string;
  onPhoneChange: (v: string) => void;
  clientNotes: string;
  onNotesChange: (v: string) => void;
  intakePrompt?: string | null;
}

export function BookingClientFields({
  clientName,
  onNameChange,
  clientEmail,
  onEmailChange,
  clientPhone,
  onPhoneChange,
  clientNotes,
  onNotesChange,
  intakePrompt,
}: BookingClientFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div>
        <label htmlFor="booking-client-name" className="block text-[11px] font-semibold text-on-surface-variant mb-1">
          {t("bio.bookingFullNameLabel")}
        </label>
        <div className="relative">
          <User className="absolute start-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-outline" />
          <input
            id="booking-client-name"
            type="text"
            required
            value={clientName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={t("bio.bookingFullNamePlaceholder")}
            className="w-full ps-9 pe-3 py-2 rounded-xl text-xs bg-surface-container-lowest/85 border border-outline-variant/35 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label htmlFor="booking-client-email" className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            {t("bio.bookingEmailLabel")}
          </label>
          <div className="relative">
            <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-outline" />
            <input
              id="booking-client-email"
              type="email"
              required
              value={clientEmail}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="name@example.com"
              className="w-full ps-9 pe-3 py-2 rounded-xl text-xs bg-surface-container-lowest/85 border border-outline-variant/35 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
          </div>
        </div>
        <div>
          <label htmlFor="booking-client-phone" className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            {t("bio.bookingPhoneFieldLabel")}
          </label>
          <div className="relative">
            <Phone className="absolute start-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-outline" />
            <input
              id="booking-client-phone"
              type="tel"
              value={clientPhone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="+966 5x xxx xxxx"
              className="w-full ps-9 pe-3 py-2 rounded-xl text-xs bg-surface-container-lowest/85 border border-outline-variant/35 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="booking-client-notes" className="text-[11px] font-semibold text-on-surface-variant mb-1 flex items-center gap-1">
          <MessageSquare className="w-3 h-3 text-primary" />
          <span>{intakePrompt || t("bio.bookingNotesDefaultLabel")}</span>
        </label>
        <textarea
          id="booking-client-notes"
          rows={2}
          maxLength={500}
          value={clientNotes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder={t("bio.bookingNotesPlaceholder")}
          className="w-full px-3 py-2 rounded-xl text-xs bg-surface-container-lowest/85 border border-outline-variant/35 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary resize-none"
        />
      </div>
    </>
  );
}
