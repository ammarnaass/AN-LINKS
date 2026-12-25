import type { AdminTransaction, GatewayId } from "../types/admin.types";

export type RawInvoice = {
  id: string;
  invoiceNumber: string;
  amountTotal: number;
  currency: string;
  gatewayCode: string;
  planId?: string | null;
  billingCycle?: string | null;
  status: string;
  createdAt: Date | string;
  user?: {
    username?: string | null;
    email?: string | null;
    profile?: { displayName?: string | null } | null;
  } | null;
};

function resolveTransactionPlan(inv: RawInvoice): AdminTransaction["plan"] {
  const cycle = String(inv.billingCycle || "").toUpperCase();
  if (cycle === "LIFETIME") return "PRO_LIFETIME";
  if (cycle === "YEARLY") return "PRO_YEARLY";
  if (cycle === "MONTHLY") return "PRO_MONTHLY";
  if (inv.planId) return inv.planId;
  return "STORE_COMMISSION";
}

function resolveTransactionStatus(status: string): AdminTransaction["status"] {
  const upper = String(status || "").toUpperCase();
  if (upper === "PAID") return "COMPLETED";
  if (upper === "REFUNDED") return "REFUNDED";
  if (upper === "FAILED") return "FAILED";
  return "PENDING";
}

export function mapInvoiceToTransaction(inv: RawInvoice): AdminTransaction {
  return {
    id: inv.id,
    transactionNumber: inv.invoiceNumber,
    customerName: inv.user?.profile?.displayName || inv.user?.username || "Unknown",
    customerEmail: inv.user?.email || "",
    amount: Number(inv.amountTotal ?? 0),
    currency: inv.currency,
    gateway: inv.gatewayCode as GatewayId,
    plan: resolveTransactionPlan(inv),
    status: resolveTransactionStatus(inv.status),
    createdAt: inv.createdAt instanceof Date ? inv.createdAt.toISOString() : String(inv.createdAt),
  };
}
