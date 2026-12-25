import crypto from "crypto";
import { prisma } from "@/shared/db";
import { getPlatformSettingsAsync, getStatefulSettings } from "@/shared/lib/platform-runtime.server";
import type { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { toNfcCardDto } from "./nfc-card.mapper";
import { buildNfcCardUpdateData } from "./nfc-card-validation.helper";

export { resolveNfcScan, validateNfcRedirectUrl } from "./nfc-scan.service";
export type { NfcScanResolution } from "./nfc-scan.service";

export function buildDefaultCardCode(username: string): string {
  const cleaned = username.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return `an-${cleaned || "card"}`;
}

async function resolveUniqueCardCode(username: string): Promise<string> {
  const cleaned = username.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const candidate = buildDefaultCardCode(username);

  if (cleaned) {
    const existing = await prisma.nfcCard.findUnique({
      where: { cardCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  for (let i = 0; i < 5; i++) {
    const suffix = crypto.randomBytes(2).toString("hex");
    const uniqueCandidate = `${candidate}-${suffix}`;
    const conflict = await prisma.nfcCard.findUnique({
      where: { cardCode: uniqueCandidate },
      select: { id: true },
    });
    if (!conflict) return uniqueCandidate;
  }
  return `${candidate}-${Date.now().toString(36)}`;
}

/** Retrieve or lazily provision the user's NFC card configuration. */
export async function getOrCreateUserNfcCard(userId: string): Promise<NfcCardConfigDTO> {
  const [user, platformSettings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    }),
    getPlatformSettingsAsync(),
  ]);
  if (!user) throw new Error("المستخدم غير موجود");

  const existing = await prisma.nfcCard.findUnique({ where: { userId } });
  if (existing) {
    return toNfcCardDto(
      existing,
      user.username,
      user.profile?.avatarUrl || null,
      platformSettings.canonicalDomain
    );
  }

  const cardCode = await resolveUniqueCardCode(user.username);
  const row = await prisma.nfcCard.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      cardCode,
      cardTitle: user.profile?.displayName || user.username,
      cardSubtitle: `@${user.username}`,
      accentColor: user.profile?.accentColor || "#4edea3",
      barcodeValue: `AN-${user.username.toUpperCase()}`.slice(0, 32),
      vcardPhone: user.profile?.phone || null,
      vcardEmail: null,
    },
  });

  return toNfcCardDto(
    row,
    user.username,
    user.profile?.avatarUrl || null,
    platformSettings.canonicalDomain
  );
}

/** Validate and persist updates to a user's NFC card configuration. */
export async function updateUserNfcCard(
  userId: string,
  input: UpdateNfcCardInput
): Promise<NfcCardConfigDTO> {
  const current = await getOrCreateUserNfcCard(userId);
  const data = await buildNfcCardUpdateData(current, input);

  const updated = await prisma.nfcCard.update({
    where: { userId },
    data,
  });

  return toNfcCardDto(
    updated,
    current.username,
    current.avatarUrl,
    getStatefulSettings().canonicalDomain
  );
}
