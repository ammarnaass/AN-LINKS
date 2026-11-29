import { prisma } from "@/shared/db";

export interface LinkVariantTarget {
  id?: string;
  title: string;
  url: string;
  abTestEnabled?: boolean | null;
  abVariantTitle?: string | null;
  abVariantUrl?: string | null;
}

export interface ResolvedVariant {
  variant: "A" | "B";
  url: string;
  title: string;
}

export interface AbTestPerformance {
  totalClicks: number;
  splitA: {
    clicks: number;
    percentage: number;
  };
  splitB: {
    clicks: number;
    percentage: number;
  };
  winningVariant: "A" | "B" | null;
  conversionLiftPercent: number;
}

/**
 * Resolves which variant (A or B) to direct the visitor to.
 * Defaults to 50/50 equal randomized traffic split when A/B testing is enabled.
 */
export function resolveLinkVariant(
  link: LinkVariantTarget,
  randomSeed: number = Math.random()
): ResolvedVariant {
  if (!link.abTestEnabled || !link.abVariantUrl) {
    return {
      variant: "A",
      url: link.url,
      title: link.title,
    };
  }

  // 50/50 split
  if (randomSeed < 0.5) {
    return {
      variant: "A",
      url: link.url,
      title: link.title,
    };
  }

  return {
    variant: "B",
    url: link.abVariantUrl,
    title: link.abVariantTitle || link.title,
  };
}

/**
 * Calculates statistical conversion lift and performance between Variant A and Variant B.
 */
export function calculateAbTestPerformance(
  clicksA: number = 0,
  clicksB: number = 0
): AbTestPerformance {
  const safeClicksA = Math.max(0, clicksA);
  const safeClicksB = Math.max(0, clicksB);
  const totalClicks = safeClicksA + safeClicksB;

  const pctA = totalClicks > 0 ? Math.round((safeClicksA / totalClicks) * 100) : 0;
  const pctB = totalClicks > 0 ? Math.round((safeClicksB / totalClicks) * 100) : 0;

  let winningVariant: "A" | "B" | null = null;
  let conversionLiftPercent = 0;

  if (safeClicksA > safeClicksB) {
    winningVariant = "A";
    if (safeClicksB > 0) {
      conversionLiftPercent = Math.round(((safeClicksA - safeClicksB) / safeClicksB) * 100);
    }
  } else if (safeClicksB > safeClicksA) {
    winningVariant = "B";
    if (safeClicksA > 0) {
      conversionLiftPercent = Math.round(((safeClicksB - safeClicksA) / safeClicksA) * 100);
    }
  }

  return {
    totalClicks,
    splitA: {
      clicks: safeClicksA,
      percentage: pctA,
    },
    splitB: {
      clicks: safeClicksB,
      percentage: pctB,
    },
    winningVariant,
    conversionLiftPercent,
  };
}

/**
 * Increments the variant click counter in the database.
 */
export async function recordVariantClickTx(
  dbClient: typeof prisma = prisma,
  linkId: string,
  variant: "A" | "B"
): Promise<void> {
  const updateData =
    variant === "A"
      ? { abClicksA: { increment: 1 } }
      : { abClicksB: { increment: 1 } };

  await dbClient.link.update({
    where: { id: linkId },
    data: updateData,
  });
}
