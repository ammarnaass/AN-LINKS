"use client";

import React from "react";
import { AdminPlatformSettings } from "../types/admin.types";
import { AppCard, AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Power } from "lucide-react";

interface AdminSettingsMaintenanceCardProps {
  formData: AdminPlatformSettings;
  onChange: (patch: Partial<AdminPlatformSettings>) => void;
}

export function AdminSettingsMaintenanceCard({
  formData,
  onChange,
}: AdminSettingsMaintenanceCardProps) {
  const { t } = useTranslation();

  return (
    <AppCard className="p-6 bg-surface-container-low border-outline-variant/30 space-y-5">
      <div className="flex items-center gap-2">
        <Power className="w-5 h-5 text-amber-400" />
        <h4 className="font-bold text-sm text-on-surface">{t("admin.settings.maintenanceSection")}</h4>
      </div>

      <div className="space-y-4 divide-y divide-outline-variant/20">
        <div className="flex items-center justify-between pt-2">
          <div>
            <p className="text-sm font-bold text-on-surface">{t("admin.settings.maintenanceTitle")}</p>
            <p className="text-xs text-on-surface-variant">{t("admin.settings.maintenanceDesc")}</p>
          </div>
          <button
            type="button"
            onClick={() => onChange({ maintenanceMode: !formData.maintenanceMode })}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              formData.maintenanceMode
                ? "bg-error text-white shadow-md shadow-error/20"
                : "bg-surface-container text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {formData.maintenanceMode ? t("admin.settings.maintenanceOn") : t("admin.settings.maintenanceOff")}
          </button>
        </div>

        {formData.maintenanceMode && (
          <div className="pt-3">
            <AppInput
              label={t("admin.settings.maintenanceMsgLabel")}
              value={formData.maintenanceMessage}
              onChange={(e) => onChange({ maintenanceMessage: e.target.value })}
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-4">
          <div>
            <p className="text-sm font-bold text-on-surface">{t("admin.settings.registrationTitle")}</p>
            <p className="text-xs text-on-surface-variant">{t("admin.settings.registrationDesc")}</p>
          </div>
          <button
            type="button"
            onClick={() => onChange({ allowRegistration: !formData.allowRegistration })}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              formData.allowRegistration
                ? "bg-primary text-on-primary"
                : "bg-surface-container text-outline"
            }`}
          >
            {formData.allowRegistration ? t("admin.settings.registrationOpen") : t("admin.settings.registrationClosed")}
          </button>
        </div>
      </div>
    </AppCard>
  );
}
