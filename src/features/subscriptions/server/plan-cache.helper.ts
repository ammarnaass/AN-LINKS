import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/shared/db";

export const SUBSCRIPTION_PLANS_CACHE_TAG = "subscription-plans";

async function queryActivePublicSubscriptionPlans() {
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    include: { prices: true, quotas: true },
    orderBy: { sortOrder: "asc" },
  });
}

const cachedPlansLoader = unstable_cache(
  async () => queryActivePublicSubscriptionPlans(),
  [SUBSCRIPTION_PLANS_CACHE_TAG],
  { tags: [SUBSCRIPTION_PLANS_CACHE_TAG], revalidate: 300 }
);

/** Loads active subscription plans through Next.js tag cache, falling back safely outside Next runtime (tests). */
export async function getCachedPublicSubscriptionPlans() {
  try {
    return await cachedPlansLoader();
  } catch {
    return queryActivePublicSubscriptionPlans();
  }
}

/** Invalidates the tagged public subscription plans projection and marketing routes. */
export function invalidateSubscriptionPlansCache(): void {
  try {
    revalidateTag(SUBSCRIPTION_PLANS_CACHE_TAG);
  } catch {
    // Ignored outside Next.js request/cache context (e.g. unit tests or CLI seed).
  }
  try {
    revalidatePath("/pricing");
    revalidatePath("/");
  } catch {
    // Ignored outside Next.js runtime.
  }
}
