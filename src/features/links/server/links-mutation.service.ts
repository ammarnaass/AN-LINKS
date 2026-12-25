import { prisma } from "@/shared/db";
import type { UpdateLinkInput } from "../types/links.types";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import { ALLOWED_BENTO_SPANS } from "./link-validation.helper";
import { enforceLinkUnarchiveQuota } from "./links-route.helper";
import { resolvePlatformIdFromInput } from "./platform-lookup.helper";
import { validateLinkUpdateFields } from "./links-update-validation.helper";

/** Validates and updates a user-owned link record, enforcing quotas, schedules, and safe styles. */
export async function updateLinkById(id: string, userId: string, body: UpdateLinkInput, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const existing = await prisma.link.findFirst({ where: { id, userId } });
  if (!existing) return { ok: false as const, status: 404, error: t.linkNotFoundEdit };

  if (body.isArchived === false && existing.isArchived === true) {
    const quotaErr = await enforceLinkUnarchiveQuota(userId, locale);
    if (quotaErr) return { ok: false as const, status: 403, error: quotaErr };
  }

  const parsed = validateLinkUpdateFields(body, existing, locale);
  if (!parsed.ok) return { ok: false as const, status: 400, error: parsed.error };

  const resolvedPlatformId =
    typeof body.platformId !== "undefined" ? await resolvePlatformIdFromInput(body.platformId) : undefined;

  const link = await prisma.link.update({
    where: { id },
    data: {
      ...(parsed.cleanTitle !== undefined ? { title: parsed.cleanTitle } : {}),
      ...(parsed.cleanUrl !== undefined ? { url: parsed.cleanUrl } : {}),
      ...(typeof body.type === "string" ? { type: body.type } : {}),
      ...(typeof body.icon !== "undefined" ? { icon: body.icon } : {}),
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      ...(typeof body.isPinned === "boolean" ? { isPinned: body.isPinned } : {}),
      ...(typeof body.isArchived === "boolean" ? { isArchived: body.isArchived } : {}),
      ...(typeof body.platformId !== "undefined" ? { platformId: resolvedPlatformId } : {}),
      ...(typeof body.position === "number" ? { position: body.position } : {}),
      ...(typeof parsed.cleanThumb !== "undefined" ? { thumbnailUrl: parsed.cleanThumb } : {}),
      ...(parsed.bgCheck.value !== undefined ? { customBgColor: parsed.bgCheck.value } : {}),
      ...(parsed.txtCheck.value !== undefined ? { customTextColor: parsed.txtCheck.value } : {}),
      ...(parsed.brdCheck.value !== undefined ? { customBorderColor: parsed.brdCheck.value } : {}),
      ...(parsed.shdCheck.value !== undefined ? { customShadow: parsed.shdCheck.value } : {}),
      ...(typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan)
        ? { bentoSpan: body.bentoSpan }
        : {}),
      ...(parsed.parsedStartVal !== undefined ? { scheduledStart: parsed.parsedStartVal } : {}),
      ...(parsed.parsedEndVal !== undefined ? { scheduledEnd: parsed.parsedEndVal } : {}),
      ...(parsed.cleanPin !== undefined ? { pinCode: parsed.cleanPin } : {}),
      ...(typeof body.isSensitive === "boolean" ? { isSensitive: body.isSensitive } : {}),
      ...(typeof body.abTestEnabled === "boolean" ? { abTestEnabled: body.abTestEnabled } : {}),
      ...(typeof body.abVariantTitle !== "undefined"
        ? { abVariantTitle: body.abVariantTitle ? body.abVariantTitle.trim() : null }
        : {}),
      ...(typeof parsed.cleanAbVariantUrl !== "undefined" ? { abVariantUrl: parsed.cleanAbVariantUrl } : {}),
    },
    include: { platform: true },
  });

  return { ok: true as const, link };
}

/** Deletes a user-owned link and compactly reindexes remaining positions. */
export async function deleteLinkAndReindex(id: string, userId: string, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const existing = await prisma.link.findFirst({ where: { id, userId } });
  if (!existing) return { ok: false as const, status: 404, error: t.linkNotFoundDel };

  await prisma.$transaction(async (tx) => {
    await tx.link.delete({ where: { id } });
    const remaining = await tx.link.findMany({
      where: { userId },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });
    await Promise.all(
      remaining
        .filter((item, idx) => item.position !== idx)
        .map((item) => {
          const targetIdx = remaining.findIndex((r) => r.id === item.id);
          return tx.link.update({ where: { id: item.id }, data: { position: targetIdx } });
        })
    );
  });

  return { ok: true as const, message: t.linkDeletedOk, id };
}
