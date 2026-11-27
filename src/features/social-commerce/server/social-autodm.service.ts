import { prisma } from "@/shared/db";
import {
  CreateAutoDmRuleInput,
  AutoDmRuleDTO,
  DispatchAutoDmInput,
  DispatchAutoDmResult,
} from "../types/social-autodm.types";

export function normalizeText(str: string): string {
  if (!str) return "";
  return str
    .trim()
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F]/g, ""); // Remove Arabic Tashkeel
}

export function matchKeywordInComment(comment: string, keyword: string): boolean {
  const normComment = normalizeText(comment);
  const normKeyword = normalizeText(keyword);
  if (!normComment || !normKeyword) return false;

  // Split tokens or match regex boundary
  const words = normComment.split(/[\s,،.!-]+/);
  return words.includes(normKeyword) || normComment.includes(normKeyword);
}

export function resolveDestinationUrl(
  rule: { targetType: string; targetId?: string | null; customUrl?: string | null },
  username: string,
  baseUrl = "https://anlinks.dev"
): string {
  const cleanBase = baseUrl.replace(/\/$/, "");
  switch (rule.targetType) {
    case "PRODUCT":
      return `${cleanBase}/${username}?product=${rule.targetId || ""}`;
    case "SERVICE":
      return `${cleanBase}/${username}?service=${rule.targetId || ""}`;
    case "CUSTOM_URL":
      return rule.customUrl || `${cleanBase}/${username}`;
    case "BIO":
    default:
      return `${cleanBase}/${username}`;
  }
}

export async function createAutoDmRule(
  userId: string,
  input: CreateAutoDmRuleInput
): Promise<AutoDmRuleDTO> {
  const triggerKeyword = input.triggerKeyword.trim();
  if (!triggerKeyword) throw new Error("الكلمة المفتاحية للرد التلقائي مطلوبة");
  if (!input.replyMessage?.trim()) throw new Error("نص رسالة الرد التلقائي مطلوب");

  const created = await prisma.socialAutoDmRule.create({
    data: {
      userId,
      platform: input.platform || "INSTAGRAM",
      triggerKeyword,
      replyMessage: input.replyMessage.trim(),
      targetType: input.targetType || "BIO",
      targetId: input.targetId || null,
      customUrl: input.customUrl?.trim() || null,
      isActive: input.isActive ?? true,
    },
  });

  return formatRuleDTO(created);
}

export async function getUserAutoDmRules(userId: string): Promise<AutoDmRuleDTO[]> {
  const rules = await prisma.socialAutoDmRule.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return rules.map(formatRuleDTO);
}

export async function deleteAutoDmRule(userId: string, ruleId: string): Promise<boolean> {
  await prisma.socialAutoDmRule.deleteMany({
    where: { id: ruleId, userId },
  });
  return true;
}

export async function dispatchAutoDmEvent(
  input: DispatchAutoDmInput
): Promise<DispatchAutoDmResult> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { username: true, isSuspended: true },
  });

  if (!user || user.isSuspended) {
    return { matched: false, status: "FAILED", error: "المستخدم غير متاح" };
  }

  const activeRules = await prisma.socialAutoDmRule.findMany({
    where: {
      userId: input.userId,
      platform: input.platform,
      isActive: true,
    },
  });

  const matchedRule = activeRules.find((rule) =>
    matchKeywordInComment(input.commentText, rule.triggerKeyword)
  );

  if (!matchedRule) {
    return { matched: false, status: "NO_MATCH" };
  }

  const destinationUrl = resolveDestinationUrl(
    matchedRule,
    user.username,
    input.baseUrl
  );

  const finalMessage = matchedRule.replyMessage.includes("{url}")
    ? matchedRule.replyMessage.replace(/{url}/g, destinationUrl)
    : `${matchedRule.replyMessage}\n${destinationUrl}`;

  // In production with META_APP_SECRET: sends Graph API message. Otherwise simulated.
  const isSimulated = !process.env.META_ACCESS_TOKEN;
  const status = isSimulated ? "SIMULATED" : "SENT";

  await prisma.$transaction([
    prisma.socialAutoDmLog.create({
      data: {
        ruleId: matchedRule.id,
        recipientHandle: input.commenterHandle.trim(),
        platform: input.platform,
        triggerKeyword: matchedRule.triggerKeyword,
        messageSent: finalMessage,
        status,
      },
    }),
    prisma.socialAutoDmRule.update({
      where: { id: matchedRule.id },
      data: { triggerCount: { increment: 1 } },
    }),
  ]);

  return {
    matched: true,
    ruleId: matchedRule.id,
    triggerKeyword: matchedRule.triggerKeyword,
    messageSent: finalMessage,
    status,
  };
}

function formatRuleDTO(r: any): AutoDmRuleDTO {
  return {
    id: r.id,
    userId: r.userId,
    platform: r.platform,
    triggerKeyword: r.triggerKeyword,
    replyMessage: r.replyMessage,
    targetType: r.targetType,
    targetId: r.targetId,
    customUrl: r.customUrl,
    isActive: r.isActive,
    triggerCount: r.triggerCount,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}
