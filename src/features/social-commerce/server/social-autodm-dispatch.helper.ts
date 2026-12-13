import type { SocialAutoDmRule } from "@prisma/client";
import { prisma } from "@/shared/db";
import type { AutoDmRuleDTO, DispatchAutoDmResult } from "../types/social-autodm.types";

/** Convert DB AutoDmRule row to API DTO. */
export function formatAutoDmRuleDTO(r: SocialAutoDmRule): AutoDmRuleDTO {
  return {
    id: r.id,
    userId: r.userId,
    platform: r.platform as AutoDmRuleDTO["platform"],
    triggerKeyword: r.triggerKeyword,
    replyMessage: r.replyMessage,
    targetType: r.targetType as AutoDmRuleDTO["targetType"],
    targetId: r.targetId,
    customUrl: r.customUrl,
    isActive: r.isActive,
    triggerCount: r.triggerCount,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Send Instagram Graph DM via Meta API and record delivery audit log + rule trigger count. */
export async function deliverInstagramAutoDmAndLog(params: {
  rule: SocialAutoDmRule;
  commenterHandle: string;
  platform: string;
  finalMessage: string;
}): Promise<DispatchAutoDmResult> {
  const { rule, commenterHandle, platform, finalMessage } = params;
  const recipient = commenterHandle.trim();
  const metaToken = process.env.META_ACCESS_TOKEN?.trim();
  let status: "SENT" | "SIMULATED" | "FAILED" = "SENT";
  let errorReason: string | null = null;

  if (!metaToken) {
    if (process.env.NODE_ENV === "test") status = "SIMULATED";
    else {
      status = "FAILED";
      errorReason = "META_ACCESS_TOKEN_NOT_CONFIGURED";
    }
  } else {
    try {
      const apiRes = await fetch(
        `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(metaToken)}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipient: { id: recipient }, message: { text: finalMessage } }),
        }
      );
      if (!apiRes.ok) {
        status = "FAILED";
        errorReason = `HTTP ${apiRes.status}`;
      }
    } catch (err) {
      status = "FAILED";
      errorReason = err instanceof Error ? err.message : "META_NETWORK_ERROR";
    }
  }

  const logData = {
    ruleId: rule.id,
    recipientHandle: recipient,
    platform,
    triggerKeyword: rule.triggerKeyword,
    messageSent: finalMessage,
    status,
    ...(errorReason ? { errorReason } : {}),
  };

  if (status === "FAILED") {
    await prisma.socialAutoDmLog.create({ data: logData });
  } else {
    await prisma.$transaction([
      prisma.socialAutoDmLog.create({ data: logData }),
      prisma.socialAutoDmRule.update({ where: { id: rule.id }, data: { triggerCount: { increment: 1 } } }),
    ]);
  }

  return {
    matched: true,
    ruleId: rule.id,
    triggerKeyword: rule.triggerKeyword,
    messageSent: finalMessage,
    status,
    ...(errorReason ? { error: errorReason } : {}),
  };
}
