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
