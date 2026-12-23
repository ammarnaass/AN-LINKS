import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  computeNfcConfigVersion,
  resolveNfcProductConfig,
  validateNfcProductConfigInput,
} from "@/shared/utils/nfc-product-config.schema";

export class NfcProductConfigError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function getNfcProductConfigState(options?: { strictDb?: boolean }): Promise<{
  config: NfcProductConfig;
  configVersion: string;
  updatedAt: string | null;
}> {
  try {
    const row = await prisma.platformSetting.findUnique({
      where: { id: "global" },
      select: { nfcProductConfig: true, updatedAt: true },
    });
    const config = resolveNfcProductConfig(row?.nfcProductConfig ?? null);
    return {
      config,
      configVersion: computeNfcConfigVersion(config),
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  } catch (err) {
    if (options?.strictDb) {
      throw new NfcProductConfigError("Service temporarily unable to load product configuration", 503);
    }
    console.warn("Falling back to default NFC product config on non-strict read:", err);
    const config = resolveNfcProductConfig(null);
    return { config, configVersion: computeNfcConfigVersion(config), updatedAt: null };
  }
}

export async function updateNfcProductConfigByAdmin(params: {
  adminUserId: string;
  rawConfig: unknown;
  expectedUpdatedAt?: string | null;
}): Promise<{ config: NfcProductConfig; configVersion: string; updatedAt: string }> {
  const checked = validateNfcProductConfigInput(params.rawConfig);
  if (!checked.valid) {
    throw new NfcProductConfigError(checked.error, 400);
  }
  const nextConfig = checked.config;

  const refCurr = await prisma.currencyConfig.findUnique({
    where: { code: nextConfig.referenceCurrency },
    select: { code: true, isActive: true },
  });
  if (!refCurr || !refCurr.isActive) {
    throw new NfcProductConfigError(`Reference currency ${nextConfig.referenceCurrency} must be active`, 400);
  }

  const existing = await prisma.platformSetting.findUnique({
    where: { id: "global" },
    select: { id: true, nfcProductConfig: true, updatedAt: true },
  });

  if (existing && params.expectedUpdatedAt) {
    const expectedDate = new Date(params.expectedUpdatedAt);
    if (!Number.isFinite(expectedDate.getTime()) || existing.updatedAt.getTime() !== expectedDate.getTime()) {
      throw new NfcProductConfigError("Product configuration was modified by another admin; please refresh", 409);
    }
  }

  const jsonVal = nextConfig as unknown as Prisma.InputJsonValue;
  let savedAt: Date;

  if (!existing) {
    const created = await prisma.platformSetting.upsert({
      where: { id: "global" },
      create: { id: "global", nfcProductConfig: jsonVal },
      update: { nfcProductConfig: jsonVal },
      select: { updatedAt: true },
    });
    savedAt = created.updatedAt;
  } else {
    const res = await prisma.platformSetting.updateMany({
      where: {
        id: "global",
        ...(params.expectedUpdatedAt ? { updatedAt: existing.updatedAt } : {}),
      },
      data: { nfcProductConfig: jsonVal },
    });
    if (res.count === 0) {
      throw new NfcProductConfigError("Product configuration changed concurrently; please refresh", 409);
    }
    const fresh = await prisma.platformSetting.findUnique({
      where: { id: "global" },
      select: { updatedAt: true },
    });
    savedAt = fresh?.updatedAt ?? new Date();
  }

  const configVersion = computeNfcConfigVersion(nextConfig);
  await Promise.resolve(
    prisma.financialAuditLog?.create?.({
      data: {
        adminId: params.adminUserId,
        action: "UPDATE_NFC_PRODUCT_CONFIG",
        entity: "PlatformSetting",
        entityId: "global",
        details: {
          configVersion,
          referenceCurrency: nextConfig.referenceCurrency,
          baseCardPrice: nextConfig.baseCardPrice,
          isOrderingEnabled: nextConfig.isOrderingEnabled,
          before: existing?.nfcProductConfig ?? null,
        } as Prisma.InputJsonValue,
      },
    })
  ).catch(() => {});

  return { config: nextConfig, configVersion, updatedAt: savedAt.toISOString() };
}

export async function listActiveNfcCurrencyCodes(): Promise<string[]> {
  const rows = await prisma.currencyConfig.findMany({
    where: { isActive: true },
    orderBy: [{ isBaseCurrency: "desc" }, { code: "asc" }],
    select: { code: true },
  });
  return rows.map((r) => r.code);
}
