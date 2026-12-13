"use client";

import React, { useState } from "react";
import { Calendar, Layers, Clock, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppointmentsStatsCards } from "./AppointmentsStatsCards";
import { BookingsListTab } from "./BookingsListTab";
import { ServicesCatalogTab } from "./ServicesCatalogTab";
import { AvailabilityRulesTab } from "./AvailabilityRulesTab";
import { GoogleCalendarConnectCard } from "./GoogleCalendarConnectCard";
import { useAppointmentsStudio } from "../hooks/useAppointmentsStudio";

export function AppointmentsStudio() {
  const { t, direction } = useTranslation();
  const [activeTab, setActiveTab] = useState<"bookings" | "services" | "availability" | "calendar">("bookings");
  const {
    loading,
    error,
    stats,
    bookings,
    services,
    availability,
    timezone,
    exceptions,
    quota,
    fetchOverview,
    handleStatusChange,
    handleSaveAvailability,
  } = useAppointmentsStudio(t);

  return (
    <div dir={direction} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-on-surface tracking-tight">
            {t("appointments.studioTitle")}
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">{t("appointments.studioSubtitle")}</p>
        </div>
        <button
          onClick={fetchOverview}
          disabled={loading}
          className="p-2 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface hover:bg-surface-container self-start sm:self-auto transition-all"
          title={t("appointments.refreshTitle")}
          aria-label={t("appointments.refreshTitle")}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-primary" : ""}`} />
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-bold">
          {error}
        </div>
      )}

      <AppointmentsStatsCards stats={stats} />

      <div className="border-b border-outline-variant/20 flex gap-2 overflow-x-auto">
        {[
          { id: "bookings", label: t("appointments.tabBookings"), icon: Calendar },
          { id: "services", label: t("appointments.tabServices"), icon: Layers },
          { id: "availability", label: t("appointments.tabAvailability"), icon: Clock },
          { id: "calendar", label: t("appointments.tabCalendar"), icon: RefreshCw },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap ${isActive
                ? "border-primary text-primary"
                : "border-transparent text-on-surface-variant hover:text-on-surface"
                }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="pt-2">
        {activeTab === "bookings" && (
          <BookingsListTab bookings={bookings} creatorTimezone={timezone} onStatusChange={handleStatusChange} />
        )}
        {activeTab === "services" && <ServicesCatalogTab services={services} quota={quota} onRefresh={fetchOverview} />}
        {activeTab === "availability" && (
          <AvailabilityRulesTab
            initialRules={availability}
            initialTimezone={timezone}
            exceptions={exceptions}
            onSave={handleSaveAvailability}
            onRefresh={fetchOverview}
          />
        )}
        {activeTab === "calendar" && <GoogleCalendarConnectCard />}
      </div>
    </div>
  );
}
