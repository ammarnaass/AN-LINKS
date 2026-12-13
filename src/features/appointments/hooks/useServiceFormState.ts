"use client";

import type React from "react";
import { useState } from "react";
import type { ConsultationServiceItem, MeetingType } from "../types/appointments.types";
import { saveConsultationService } from "../services/appointments.client";

/** Manage consultation service form state and save submission. */
export function useServiceFormState(params: {
  initialService: ConsultationServiceItem | null;
  allowPaidServices: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  t: (key: string) => string;
}) {
  const { initialService, allowPaidServices, onClose, onSaved, t } = params;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setIsSubmitting(true);
      const endpoint = isEdit
        ? `/api/appointments/services/${initialService!.id}`
        : "/api/appointments/services";
      const method = isEdit ? "PATCH" : "POST";

      const { ok, data } = await saveConsultationService(endpoint, method, {
        title,
        description,
        durationMinutes: Number(duration),
        price: Number(price),
        currency,
        meetingType,
        meetingLocation,
        bufferMinutes: Number(bufferMinutes),
        intakePrompt,
      });
      if (!ok || !data.success) {
        setError(data.error || t("appointments.serviceSaveError"));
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

  return {
    isEdit, title, setTitle, description, setDescription, duration, setDuration,
    price, setPrice, currency, setCurrency, meetingType, setMeetingType,
    meetingLocation, setMeetingLocation, bufferMinutes, setBufferMinutes,
    intakePrompt, setIntakePrompt, isSubmitting, error, handleSubmit,
  };
}
