import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/shared/db";
import { readAiPrefsAndCheckQuota, recordAiUsage } from "@/features/ai/ai-copilot.service";
import {
  generateProductBlueprint,
  publishAiProductDirectly,
} from "@/features/ai/server/ai-product-copilot.service";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح لك بالوصول" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === "publish") {
      if (!body.blueprint) {
        return NextResponse.json({ success: false, error: "مخطط المنتج الرقمي مطلوب للنشر" }, { status: 400 });
      }

      const published = await publishAiProductDirectly({
        creatorId: session.user.id,
        blueprint: body.blueprint,
        customPrice: body.customPrice ? Number(body.customPrice) : undefined,
      });

      return NextResponse.json({ success: true, product: published }, { status: 201 });
    }

    if (!body.topic || typeof body.topic !== "string") {
      return NextResponse.json({ success: false, error: "يرجى تحديد موضوع المنتج الرقمي" }, { status: 400 });
    }

    if (session.user.role !== "ADMIN") {
      const sub = await prisma.userSubscription.findFirst({
        where: { userId: session.user.id, status: { in: ["ACTIVE", "TRIAL"] } },
        include: { plan: { include: { quotas: true } } },
      });
      const planSlug = sub?.plan?.slug || "free";
      const quota = await readAiPrefsAndCheckQuota(session.user.id, planSlug, session.user.role);
      if (sub?.plan?.quotas?.allowAiCopilot === false || !quota.allowed) {
        return NextResponse.json(
          { success: false, error: "الحد اليومي أو باقة الاشتراك لا تسمح بتوليد منتجات إضافية اليوم" },
          { status: 403 }
        );
      }
    }

    const blueprint = await generateProductBlueprint({
      topic: body.topic,
      targetAudience: body.targetAudience,
      category: body.category,
      tone: body.tone,
      language: body.language,
    });
    await recordAiUsage(session.user.id, 650);

    return NextResponse.json({ success: true, blueprint });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "فشل توليد المنتج بالذكاء الاصطناعي" },
      { status: 400 }
    );
  }
}
