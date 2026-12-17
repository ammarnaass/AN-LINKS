export interface AudienceCustomerDTO {
  id: string;
  creatorId: string;
  email: string;
  name: string | null;
  phone: string | null;
  tags: string[];
  totalSpent: number;
  ordersCount: number;
  bookingsCount: number;
  lastInteractionAt: string;
  createdAt: string;
}

export interface UpsertAudienceCustomerInput {
  creatorId: string;
  email: string;
  name?: string | null;
  phone?: string | null;
  tag?: string;
  orderAmount?: number;
  currency?: string | null;
  isBooking?: boolean;
}

export interface CrmSummaryStats {
  totalCustomers: number;
  vipCount: number;
  totalLtv: number;
  repeatBuyers: number;
  baseCurrency?: string;
}
