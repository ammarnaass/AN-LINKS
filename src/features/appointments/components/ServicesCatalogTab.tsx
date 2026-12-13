"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Sparkles, Crown } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { ConsultationServiceItem } from "../types/appointments.types";
import { ServiceFormModal } from "./ServiceFormModal";
import { ServiceCatalogCard } from "./ServiceCatalogCard";
import {
  deleteConsultationService,
  toggleConsultationServiceActive,
} from "../services/appointments.client";

interface ServicesCatalogTabProps {
  services: ConsultationServiceItem[];
  quota: {
    allowAppointments: boolean;
    maxServices: number;
    allowPaidServices: boolean;
    storeCommissionRate: number;
  };
  onRefresh: () => Promise<void>;
}

export function ServicesCatalogTab({ services, quota, onRefresh }: ServicesCatalogTabProps) {
  const { t } = useTranslation();
  const [editingService, setEditingService] = useState<ConsultationServiceItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const canCreateMore = services.length < quota.maxServices;

  const handleToggleActive = async (service: ConsultationServiceItem) => {
    setActionError(null);
    try {
      const { ok, data } = await toggleConsultationServiceActive(service.id, !service.isActive);
      if (ok) {
        await onRefresh();
      } else {
        setActionError(data.error || t("appointments.toggleServiceError"));
      }
    } catch {
      setActionError(t("appointments.toggleServiceNetError"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      const { ok, data } = await deleteConsultationService(deletingId);
      if (ok) {
        setDeletingId(null);
        await onRefresh();
      } else {
        setActionError(data.error || t("appointments.deleteServiceError"));
      }
    } catch {
      setActionError(t("appointments.deleteServiceNetError"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {actionError && <p className="text-xs text-error font-semibold bg-error/10 p-3 rounded-xl">{actionError}</p>}
      {!quota.allowAppointments && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-on-surface">
            <Crown className="w-5 h-5 text-amber-500 shrink-0" />
            <div>
              <span className="font-bold block">{t("appointments.freePlanNoticeTitle")}</span>
              <span className="text-on-surface-variant">{t("appointments.freePlanNoticeDesc", { rate: quota.storeCommissionRate })}</span>
            </div>
          </div>
          <Link
            href="/pricing"
            className="px-3.5 py-2 rounded-xl bg-primary text-on-primary font-bold whitespace-nowrap self-start sm:self-auto"
          >
            {t("appointments.upgradePlanBtn")}
          </Link>
        </div>
      )}

      <div className="flex justify-between items-center gap-3 flex-wrap">
        <p className="text-xs text-on-surface-variant font-medium">
          {t("appointments.servicesQuotaLine", {
            count: services.length,
            max: quota.allowAppointments ? t("appointments.unlimitedLabel") : quota.maxServices,
            rate: quota.storeCommissionRate,
          })}
        </p>
        <button
          onClick={() => setIsCreating(true)}
          disabled={!canCreateMore}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 transition-all shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("appointments.newServiceBtn")}
        </button>
      </div>

      {services.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-outline-variant/30 bg-surface-container/20">
          <Sparkles className="w-10 h-10 text-primary/40 mx-auto mb-2" />
          <p className="text-sm font-bold text-on-surface mb-1">{t("appointments.noServicesTitle")}</p>
          <p className="text-xs text-on-surface-variant">{t("appointments.noServicesDesc")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {services.map((s) => (
            <ServiceCatalogCard
              key={s.id}
              service={s}
              onToggleActive={(item) => void handleToggleActive(item)}
              onEdit={setEditingService}
              onDelete={setDeletingId}
            />
          ))}
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(deletingId)}
        title={t("appointments.deleteServiceConfirmTitle")}
        description={t("appointments.deleteServiceConfirmDesc")}
        confirmLabel={t("common.delete")}
        isLoading={isDeleting}
        onClose={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
      />

      {(isCreating || editingService) && (
        <ServiceFormModal
          initialService={editingService}
          allowPaidServices={quota.allowPaidServices}
          onClose={() => {
            setIsCreating(false);
            setEditingService(null);
          }}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
}
