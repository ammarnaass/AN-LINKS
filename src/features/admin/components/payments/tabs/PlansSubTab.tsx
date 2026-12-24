"use client";

import React, { useState } from "react";
import { ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { AdminCurrencyItem, AdminSubscriptionPlanItem, UpsertPlanInput } from "../../../types/admin.types";
import { PlanEditorModal } from "../modals/PlanEditorModal";
import { PlanPricingCard } from "./plans/PlanPricingCard";
import { PlansCycleHeader } from "./plans/PlansCycleHeader";

export interface PlansSubTabProps {
  plans: AdminSubscriptionPlanItem[];
  currencies?: AdminCurrencyItem[];
  onSavePlan: (input: UpsertPlanInput) => Promise<boolean>;
  onDeletePlan: (id: string) => Promise<boolean>;
  isSaving?: boolean;
  onOpenCreatePlan?: () => void;
  onOpenEditPlan?: (plan: AdminSubscriptionPlanItem) => void;
}

export function PlansSubTab({
  plans, currencies = [], onSavePlan, onDeletePlan, isSaving = false, onOpenCreatePlan, onOpenEditPlan,
}: PlansSubTabProps) {
  const { t, locale, direction } = useTranslation();
  const [cycle, setCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [selectedPlan, setSelectedPlan] = useState<AdminSubscriptionPlanItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  const handleCreateNew = () => {
    if (onOpenCreatePlan) onOpenCreatePlan();
    else { setSelectedPlan(null); setIsModalOpen(true); }
  };

  const handleEdit = (plan: AdminSubscriptionPlanItem) => {
    if (onOpenEditPlan) onOpenEditPlan(plan);
    else { setSelectedPlan(plan); setIsModalOpen(true); }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    setDeletingId(id);
    try {
      await onDeletePlan(id);
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      <PlansCycleHeader cycle={cycle} onCycleChange={setCycle} onCreateNew={handleCreateNew} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {plans.map((plan) => (
          <PlanPricingCard
            key={plan.id}
            plan={plan}
            cycle={cycle}
            isDeleting={deletingId === plan.id}
            onEdit={handleEdit}
            onDelete={(id, name) => setPendingDelete({ id, name })}
          />
        ))}
      </div>

      {!onOpenCreatePlan && !onOpenEditPlan && (
        <PlanEditorModal
          isOpen={isModalOpen}
          plan={selectedPlan}
          currencies={currencies}
          onClose={() => { setIsModalOpen(false); setSelectedPlan(null); }}
          onSave={onSavePlan}
          isSaving={isSaving}
        />
      )}

      <ConfirmActionModal
        isOpen={Boolean(pendingDelete)}
        title={t("admin.financials.plans.deleteConfirmTitle").replace("{name}", pendingDelete?.name || "")}
        confirmLabel={t("common.delete")}
        isLoading={Boolean(pendingDelete && deletingId === pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export { PlanPricingCard, PlansCycleHeader };
