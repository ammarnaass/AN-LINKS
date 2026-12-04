"use client";

import React from "react";
import { CreditCard, Package, Sliders, Coins, Tag, Receipt } from "lucide-react";
import type { AdminTabKey } from "../types/admin.types";
import type { FinancialSubTab } from "../hooks/useAdminFinancials";

export interface AdminFinancialSliceConfig {
  subTab: FinancialSubTab;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}

export const ADMIN_FINANCIAL_SLICE_CONFIG: Partial<
  Record<AdminTabKey, AdminFinancialSliceConfig>
> = {
  gateways: {
    subTab: "gateways",
    icon: <CreditCard className="w-4 h-4" />,
    title: "بوابات الدفع والتحصيل الإلكتروني",
    subtitle: "إعداد وتفعيل مفاتيح API لبوابات الدفع المحلية والعالمية (Mada, Apple Pay, Stripe, Moyasar, PayPal)",
  },
  subscriptions: {
    subTab: "plans",
    icon: <Package className="w-4 h-4" />,
    title: "خطط وباقات اشتراكات المنصة",
    subtitle: "إنشاء وإدارة باقات الاشتراك (Free, Pro, Business) والأسعار الشهرية والسنوية ومميزاتها",
  },
  plans: {
    subTab: "plans",
    icon: <Package className="w-4 h-4" />,
    title: "خطط وباقات اشتراكات المنصة",
    subtitle: "إنشاء وإدارة باقات الاشتراك (Free, Pro, Business) والأسعار الشهرية والسنوية ومميزاتها",
  },
  quotas: {
    subTab: "quotas",
    icon: <Sliders className="w-4 h-4" />,
    title: "محددات وصلاحيات الباقات (Quotas)",
    subtitle: "ضبط القيود الرقمية لعدد الروابط، النطاقات المخصصة، إزالة العلامة المائية، وبكسل التتبع",
  },
  currencies: {
    subTab: "currencies",
    icon: <Coins className="w-4 h-4" />,
    title: "العملات الرسمية وأسعار الصرف",
    subtitle: "تحديد العملة الأساسية للمنصة وضبط أسعار الصرف للريال السعودي، الدرهم، الدولار، واليورو",
  },
  coupons: {
    subTab: "coupons",
    icon: <Tag className="w-4 h-4" />,
    title: "أكواد وقسائم الخصم الترويجية",
    subtitle: "إصدار كوبونات التخفيض، نسبة الخصم، عدد مرات الاستخدام، وتواريخ انتهاء الصلاحية",
  },
  transactions: {
    subTab: "transactions",
    icon: <Receipt className="w-4 h-4" />,
    title: "سجل العمليات المالية والفواتير",
    subtitle: "متابعة الإيرادات والتحصيلات، الفواتير الصادرة للمشتركين، وسجل المعاملات والمدفوعات",
  },
  payments: {
    subTab: "transactions",
    icon: <Receipt className="w-4 h-4" />,
    title: "سجل العمليات المالية والفواتير",
    subtitle: "متابعة الإيرادات والتحصيلات، الفواتير الصادرة للمشتركين، وسجل المعاملات والمدفوعات",
  },
};
