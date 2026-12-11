export interface DashboardSummaryData {
  activeSubscribers: number;
  upcomingBookings: number;
  activeServicesCount: number;
  nextClientName: string | null;
  nextBookingTime: string | null;
  netRevenue30d: number;
  primaryCurrency?: string;
  currencyCount?: number;
  paidOrdersCount: number;
  aiGenerations: number;
  webhookConfigured: boolean;
}
