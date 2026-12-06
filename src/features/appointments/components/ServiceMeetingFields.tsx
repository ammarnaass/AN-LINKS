"use client";

import React from "react";
import { Video, Phone, MapPin } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { MeetingType } from "../types/appointments.types";

interface ServiceMeetingFieldsProps {
  meetingType: MeetingType;
  setMeetingType: (type: MeetingType) => void;
  meetingLocation: string;
  setMeetingLocation: (value: string) => void;
  intakePrompt: string;
  setIntakePrompt: (value: string) => void;
}

export function ServiceMeetingFields({
  meetingType,
  setMeetingType,
  meetingLocation,
  setMeetingLocation,
  intakePrompt,
  setIntakePrompt,
}: ServiceMeetingFieldsProps) {
  const { t, direction } = useTranslation();

  return (
    <>
      <div>
        <label className="block font-semibold text-on-surface mb-1">{t("appointments.meetingTypeLabel")}</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "ONLINE", label: t("appointments.meetingOnline"), icon: Video },
            { id: "PHONE", label: t("appointments.meetingPhone"), icon: Phone },
            { id: "IN_PERSON", label: t("appointments.meetingInPerson"), icon: MapPin },
          ].map((m) => {
            const Icon = m.icon;
            const active = meetingType === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMeetingType(m.id as MeetingType)}
                className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "bg-primary/15 border-primary text-primary"
                    : "bg-surface-container-high border-outline-variant/20 text-on-surface-variant"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {meetingType !== "PHONE" && (
        <div>
          <label className="block font-semibold text-on-surface mb-1">
            {meetingType === "ONLINE"
              ? t("appointments.meetingUrlLabel")
              : t("appointments.meetingAddressLabel")}
          </label>
          <input
            type={meetingType === "ONLINE" ? "url" : "text"}
            required={meetingType === "IN_PERSON"}
            dir={meetingType === "ONLINE" ? "ltr" : direction}
            value={meetingLocation}
            onChange={(e) => setMeetingLocation(e.target.value)}
            placeholder={
              meetingType === "ONLINE"
                ? t("appointments.meetingUrlPlaceholder")
                : t("appointments.meetingAddressPlaceholder")
            }
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
          />
        </div>
      )}

      <div>
        <label className="block font-semibold text-on-surface mb-1">{t("appointments.intakePromptLabel")}</label>
        <input
          type="text"
          value={intakePrompt}
          onChange={(e) => setIntakePrompt(e.target.value)}
          placeholder={t("appointments.intakePromptPlaceholder")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
        />
      </div>
    </>
  );
}
