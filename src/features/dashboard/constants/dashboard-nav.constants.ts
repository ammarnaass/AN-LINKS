import {
  Link2,
  Palette,
  BarChart3,
  Settings,
  Nfc,
  Mail,
  Calendar,
  ShoppingBag,
  Users,
  UserCheck,
  LucideIcon,
} from "lucide-react";

export interface DashboardNavItem {
  href: string;
  label: string;
  labelKey: string;
  icon: LucideIcon;
  exact?: boolean;
}

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/dashboard", label: "الروابط", labelKey: "dashboard.navLinks", icon: Link2, exact: true },
  { href: "/dashboard/orders", label: "المتجر والطلبات", labelKey: "dashboard.navOrders", icon: ShoppingBag },
  { href: "/dashboard/crm", label: "العملاء (CRM)", labelKey: "dashboard.navCrm", icon: UserCheck },
  { href: "/dashboard/bookings", label: "حجز المواعيد", labelKey: "dashboard.navBookings", icon: Calendar },
  { href: "/dashboard/affiliate", label: "التسويق بالعمولة", labelKey: "dashboard.navAffiliate", icon: Users },
  { href: "/dashboard/newsletter", label: "النشرة البريدية", labelKey: "dashboard.navNewsletter", icon: Mail },
  { href: "/dashboard/appearance", label: "المظهر", labelKey: "dashboard.navAppearance", icon: Palette },
  { href: "/dashboard/nfc-card", label: "بطاقة NFC", labelKey: "dashboard.navNfcCard", icon: Nfc },
  { href: "/dashboard/analytics", label: "التحليلات", labelKey: "dashboard.navAnalytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "الإعدادات", labelKey: "dashboard.navSettings", icon: Settings },
];

export function resolveDashboardPageTitle(pathname: string, t?: (key: string) => string): string {
  const match =
    DASHBOARD_NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) || DASHBOARD_NAV_ITEMS[0];
  return t ? t(match.labelKey) : match.label;
}
