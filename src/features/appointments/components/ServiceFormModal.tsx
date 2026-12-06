"use client";

import React, { useId, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { ConsultationServiceItem, MeetingType } from "../types/appointments.types";
import { ServiceMeetingFields } from "./ServiceMeetingFields";

interface ServiceFormModalProps {
  initialService: ConsultationServiceItem | null;
  allowPaidServices: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function ServiceFormModal({
  initialService,
  allowPaidServices,
  onClose,
  onSaved,
}: ServiceFormModalProps) {
  const { t, direction } = useTranslation();
  const titleId = useId();
  const isEdit = Boolean(initialService);
  const [title, setTitle] = useState(initialService?.title || "");
  const [description, setDescription] = useState(initialService?.description || "");
  const [duration, setDuration] = useState(initialService?.durationMinutes || 30);
  const [price, setPrice] = useState(initialService?.price ?? (allowPaidServices ? 150 : 0));
  const [currency, setCurrency] = useState(initialService?.currency || "SAR");
  const [meetingType, setMeetingType] = useState<MeetingType>(
    (initialService?.meetingType as MeetingType) || "ONLINE"
  );
  const [meetingLocation, setMeetingLocation] = useState(initialService?.meetingLocation || "");
  const [bufferMinutes, setBufferMinutes] = useState(initialService?.bufferMinutes ?? 10);
  const [intakePrompt, setIntakePrompt] = useState(initialService?.intakePrompt || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(!isSubmitting, onClose);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setIsSubmitting(true);
      const endpoint = isEdit
        ? `/api/appointments/services/${initialService!.id}`
        : "/api/appointments/services";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          durationMinutes: Number(duration),
          price: Number(price),
          currency,
          meetingType,
          meetingLocation,
          bufferMinutes: Number(bufferMinutes),
          intakePrompt,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || t("appointments.serviceSaveError"));
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError(t("appointments.serviceNetworkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-surface-container rounded-3xl p-6 border border-outline-variant/30 shadow-2xl space-y-4 my-auto">
        <h3 id={titleId} className="text-base font-bold text-on-surface">
          {isEdit ? t("appointments.editServiceTitle") : t("appointments.newServiceTitle")}
        </h3>

        {error && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-on-surface mb-1">{t("appointments.serviceTitleLabel")}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("appointments.serviceTitlePlaceholder")}
              className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-semibold text-on-surface mb-1">{t("appointments.serviceDescLabel")}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("appointments.serviceDescPlaceholder")}
              className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-on-surface mb-1">{t("appointments.durationLabel")}</label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface"
              >
                {[15, 30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>{m} {t("appointments.minuteShort")}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-on-surface mb-1">{t("appointments.bufferLabel")}</label>
              <select
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface"
              >
                <option value={0}>{t("appointments.noBuffer")}</option>
                {[5, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>{m} {t("appointments.minuteShort")}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-on-surface mb-1">{t("appointments.priceLabel")}</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={price}
                  disabled={!allowPaidServices}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface disabled:opacity-60"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-1/2 px-1.5 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface"
                >
                  <option value="SAR">SAR</option>
                  <option value="AED">AED</option>
                  <option value="KWD">KWD</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
          </div>

          <ServiceMeetingFields
            meetingType={meetingType}
            setMeetingType={setMeetingType}
            meetingLocation={meetingLocation}
            setMeetingLocation={setMeetingLocation}
            intakePrompt={intakePrompt}
            setIntakePrompt={setIntakePrompt}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-outline-variant/20">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl font-semibold text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl font-bold bg-primary text-on-primary hover:bg-primary/90 cursor-pointer"
            >
              {isSubmitting ? t("common.saving") : isEdit ? t("appointments.updateServiceBtn") : t("appointments.saveServiceBtn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
