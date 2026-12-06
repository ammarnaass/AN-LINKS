"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar, Layers, Clock, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  BookingOverviewStats,
  ConsultationServiceItem,
  AvailabilityRuleInput,
  AvailabilityExceptionItem,
} from "../types/appointments.types";
import { AppointmentsStatsCards } from "./AppointmentsStatsCards";
import { BookingsListTab, BookingRecord } from "./BookingsListTab";
import { ServicesCatalogTab } from "./ServicesCatalogTab";
import { AvailabilityRulesTab } from "./AvailabilityRulesTab";
import { GoogleCalendarConnectCard } from "./GoogleCalendarConnectCard";

export function AppointmentsStudio() {
  const { t, direction } = useTranslation();
  const [activeTab, setActiveTab] = useState<"bookings" | "services" | "availability" | "calendar">("bookings");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<BookingOverviewStats>({
    totalBookings: 0,
    upcomingConfirmed: 0,
    completedBookings: 0,
    totalRevenue: 0,
    netRevenue: 0,
    currency: "SAR",
  });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ConsultationServiceItem[]>([]);
  const [availability, setAvailability] = useState<AvailabilityRuleInput[]>([]);
  const [timezone, setTimezone] = useState("Asia/Riyadh");
  const [exceptions, setExceptions] = useState<AvailabilityExceptionItem[]>([]);
  const [quota, setQuota] = useState({
    allowAppointments: true,
    maxServices: 100,
    allowPaidServices: true,
    storeCommissionRate: 5.0,
  });

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/overview");
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setStats(data.stats);
        setBookings(data.bookings || []);
        setServices(data.services || []);
        setAvailability(data.availability || []);
        if (data.timezone) setTimezone(data.timezone);
        setExceptions(data.exceptions || []);
        if (data.quota) setQuota(data.quota);
      } else {
        setError(data?.error || t("appointments.loadError"));
      }
    } catch {
      setError(t("appointments.loadNetError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleStatusChange = async (
    id: string,
    status: "COMPLETED" | "CANCELLED",
    cancelReason?: string
  ) => {
    setError(null);
    try {
      const res = await fetch(`/api/appointments/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, cancelReason }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success !== false) {
        await fetchOverview();
      } else {
        setError(data?.error || t("appointments.updateStatusError"));
      }
    } catch {
      setError(t("appointments.updateStatusNetError"));
    }
  };

  const handleSaveAvailability = async (
    rules: AvailabilityRuleInput[],
    nextTimezone: string
  ): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetch("/api/appointments/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules, timezone: nextTimezone }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success !== false) {
        await fetchOverview();
        return true;
      } else {
        setError(data?.error || t("appointments.saveAvailError"));
        return false;
      }
    } catch {
      setError(t("appointments.saveAvailNetError"));
      return false;
    }
  };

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
          <BookingsListTab
            bookings={bookings}
            creatorTimezone={timezone}
            onStatusChange={handleStatusChange}
          />
        )}
        {activeTab === "services" && (
          <ServicesCatalogTab
            services={services}
            quota={quota}
            onRefresh={fetchOverview}
          />
        )}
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
