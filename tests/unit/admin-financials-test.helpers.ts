import { vi } from "vitest";

export const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
export const TEST_ADMIN_ID = "admin_user_uuid_123";

export function createMockFinancialsPrisma() {
  const mockPrisma: any = {
    paymentGateway: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    subscriptionPlan: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    planQuota: { upsert: vi.fn() },
    planPrice: { upsert: vi.fn() },
    currencyConfig: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    promotionCoupon: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    financialInvoice: { count: vi.fn(), findMany: vi.fn(), aggregate: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    financialAuditLog: { create: vi.fn(), findMany: vi.fn() },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
  };
  return mockPrisma;
}
