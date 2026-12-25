import crypto from "crypto";
import { prisma } from "@/shared/db";
import { isUsernameReserved } from "@/shared/utils/reserved-usernames";

export interface ProvisionedOAuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  name: string;
  image?: string | null;
}

export interface ProvisionOAuthOptions {
  emailVerified?: boolean;
  provider?: string;
  providerAccountId?: string;
}

export type ProvisionOAuthFailureReason =
  | "MISSING_EMAIL"
  | "SUSPENDED"
  | "ACCOUNT_DELETED"
  | "ACCOUNT_NOT_LINKED"
  | "REGISTRATION_DISABLED"
  | "CONFLICT";

export type ProvisionOAuthResult =
  | { ok: true; user: ProvisionedOAuthUser }
  | { ok: false; reason: ProvisionOAuthFailureReason };

function sanitizeUsernameBase(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 16);
  return cleaned.length >= 3 ? cleaned : `creator_${cleaned || "user"}`;
}

export async function generateUniqueUsername(email: string): Promise<string> {
  const localPart = email.split("@")[0] || "creator";
  const base = sanitizeUsernameBase(localPart);

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate =
      attempt === 0
        ? base
        : `${base.slice(0, 14)}_${crypto.randomBytes(2).toString("hex")}`;

    if (isUsernameReserved(candidate)) continue;

    const existing = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  return `creator_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

export async function resolveOAuthReferralCode(referralCode?: string | null): Promise<string | undefined> {
  const direct = referralCode?.trim();
  if (direct) return direct;
  try {
    const { cookies } = await import("next/headers");
    return (await cookies()).get("anlinks_ref")?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}
