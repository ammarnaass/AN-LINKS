import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { CrmSummaryStats, UpsertAudienceCustomerInput } from "../types/crm.types";

/** Normalizes and trims emails before deduplicating CRM records. */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Upserts a unified creator customer profile and increments LTV / interaction counters. */
export async function upsertAudienceCustomer(input: UpsertAudienceCustomerInput) {
  const email = normalizeEmail(input.email);
  if (!email) {
    throw new Error("البريد الإلكتروني مطلوب لتحديث سجل العميل");
  }

  const existing = await prisma.audienceCustomer.findUnique({
    where: { creatorId_email: { creatorId: input.creatorId, email } },
  });

  const existingTags = Array.isArray(existing?.tags) ? existing.tags : [];
  const nextTags = input.tag && input.tag.trim()
    ? Array.from(new Set([...existingTags, input.tag.trim()]))
    : existingTags;

  const rawOrderAmount = typeof input.orderAmount === "number" && input.orderAmount > 0 ? input.orderAmount : 0;
  let orderAmount = rawOrderAmount;
  if (rawOrderAmount > 0) {
    const catalog = await getActiveCurrencyCatalog().catch(() => null);
    if (catalog) {
      const srcCurr = (input.currency || catalog.baseCurrency).trim().toUpperCase();
      orderAmount =
        srcCurr !== catalog.baseCurrency
          ? convertWithCatalog(rawOrderAmount, srcCurr, catalog.baseCurrency, catalog)
          : roundMoney(rawOrderAmount, catalog.baseCurrency);
    }
  }
  const isOrder = orderAmount > 0;
  const now = new Date();

  const updatePayload: Record<string, unknown> = {
    tags: nextTags,
    lastInteractionAt: now,
  };

  if (input.name && input.name.trim()) {
    updatePayload.name = input.name.trim();
  }
  if (input.phone && input.phone.trim()) {
    updatePayload.phone = input.phone.trim();
  }
  if (isOrder) {
    updatePayload.totalSpent = { increment: orderAmount };
    updatePayload.ordersCount = { increment: 1 };
  }
  if (input.isBooking) {
    updatePayload.bookingsCount = { increment: 1 };
  }

  return prisma.audienceCustomer.upsert({
    where: { creatorId_email: { creatorId: input.creatorId, email } },
    create: {
      creatorId: input.creatorId,
      email,
      name: input.name?.trim() || null,
      phone: input.phone?.trim() || null,
      tags: nextTags,
      totalSpent: orderAmount,
      ordersCount: isOrder ? 1 : 0,
      bookingsCount: input.isBooking ? 1 : 0,
      lastInteractionAt: now,
    },
    update: updatePayload,
  });
}

/** Lists creator CRM customers with optional search query and tag filter plus aggregate LTV stats. */
export async function getCreatorCustomers(
  creatorId: string,
  options?: { query?: string; tag?: string }
) {
  const q = options?.query?.trim() ?? "";
  const tagFilter = options?.tag?.trim() ?? "";

  const whereFilter: Record<string, unknown> = { creatorId };
  if (tagFilter) {
    whereFilter.tags = { has: tagFilter };
  }
  if (q) {
    whereFilter.OR = [
      { email: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }

  const [filteredCustomers, allCustomersForSummary, catalog] = await Promise.all([
    prisma.audienceCustomer.findMany({
      where: whereFilter,
      orderBy: [{ totalSpent: "desc" }, { lastInteractionAt: "desc" }],
      take: 200,
    }),
    prisma.audienceCustomer.findMany({
      where: { creatorId },
      select: { totalSpent: true, ordersCount: true, bookingsCount: true, tags: true },
    }),
    getActiveCurrencyCatalog().catch(() => null),
  ]);

  const baseCurrency = catalog?.baseCurrency || "USD";
  const summary: CrmSummaryStats = allCustomersForSummary.reduce(
    (acc, c) => {
      acc.totalCustomers += 1;
      acc.totalLtv += c.totalSpent;
      if (c.totalSpent >= 200 || c.ordersCount >= 2 || c.tags.includes("VIP")) {
        acc.vipCount += 1;
      }
      if (c.ordersCount + c.bookingsCount >= 2) {
        acc.repeatBuyers += 1;
      }
      return acc;
    },
    { totalCustomers: 0, vipCount: 0, totalLtv: 0, repeatBuyers: 0, baseCurrency }
  );

  return { customers: filteredCustomers, summary, baseCurrency };
}

/** Replaces the tag list on an existing customer owned by the creator. */
export async function updateCustomerTags(creatorId: string, customerId: string, tags: string[]) {
  const cleanTags = Array.from(
    new Set(tags.map((t) => t.trim().slice(0, 40)).filter(Boolean))
  ).slice(0, 20);
  const existing = await prisma.audienceCustomer.findFirst({
    where: { id: customerId, creatorId },
  });
  if (!existing) {
    throw new Error("سجل العميل غير موجود");
  }
  return prisma.audienceCustomer.update({
    where: { id: customerId },
    data: { tags: cleanTags },
  });
}

/** Resolve active creator ID from encoded username for public sponsor/CRM intake. */
export async function findActiveCreatorIdForInquiry(username: string): Promise<string | null> {
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();
  if (!cleanUsername) return null;
  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    select: { id: true, isSuspended: true },
  });
  if (!user || user.isSuspended) return null;
  return user.id;
}
