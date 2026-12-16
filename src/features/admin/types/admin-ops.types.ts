import type { NfcOrderDTO } from "@/features/nfc-card";

export interface AdminNfcOrderRow extends NfcOrderDTO {
  username: string;
  userEmail: string;
}

export interface AdminNewsletterStats {
  totalSubscribers: number;
  activeSubscribers: number;
  totalBroadcasts: number;
  deliveryRate: number;
}

export interface AdminSubscriberItem {
  id: string;
  email: string;
  name: string | null;
  creatorId: string;
  status: string;
  createdAt: string;
}

export interface AdminBroadcastItem {
  id: string;
  subject: string;
  content?: string;
  sentCount: number;
  status: string;
  createdAt: string;
}

export interface AdminBookingItem {
  id: string;
  clientName: string;
  clientEmail: string;
  startTime: string;
  status: string;
  amountPaid: number;
  platformCommission: number;
  creatorNetAmount: number;
  gatewayCode?: string | null;
  service?: { title: string; price: number; currency: string; durationMinutes: number } | null;
  creator?: { username: string; profile?: { displayName: string } | null } | null;
}

export interface AdminBookingsStats {
  totalBookings: number;
  confirmedOrCompleted: number;
  completedCount: number;
  totalServices: number;
  reportingCurrency?: string;
  totalGmvSar: number;
  totalCommissionSar: number;
}

export interface AdminPayoutRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payoutRail?: string | null;
  sarieTxRef?: string | null;
  requestedAt: string;
  transferReference?: string | null;
  user?: {
    username: string;
    email: string;
    payoutProfile?: { bankName: string; iban: string; beneficiaryName: string } | null;
  } | null;
}

export type PendingPayoutAction = "TRANSFERRED" | "REJECT" | "SARIE_DISPATCH";
