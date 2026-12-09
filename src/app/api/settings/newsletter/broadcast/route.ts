import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { buildBroadcastHtml } from "@/features/newsletter/server/broadcast-html";
import { dispatchCreatorNewsletterBroadcast } from "@/features/newsletter/server/broadcast-dispatch.helper";
import { getMailerStrings } from "@/shared/i18n/utils/mailer-i18n";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(request: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const broadcasts = await prisma.newsletterBroadcast.findMany({
      where: { creatorId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ success: true, broadcasts });
  } catch (error) {
    console.error("Fetch broadcasts error:", error);
    return NextResponse.json({ success: false, error: t.campaignsFetchErr }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(request);
  const t = getSettingsApiCopy(reqLocale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      "newsletter_broadcast",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const testOnly = Boolean(body.testOnly);
    const resumeBroadcastId = typeof body.resumeBroadcastId === "string" ? body.resumeBroadcastId.trim() : "";

    if (!subject) {
      return NextResponse.json({ success: false, error: t.campaignTitleReq }, { status: 400 });
    }
    if (!content) {
      return NextResponse.json({ success: false, error: t.campaignBodyReq }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, username: true, preferredLocale: true, profile: { select: { displayName: true } } },
    });
    const creatorName = creator?.profile?.displayName || creator?.username || "Creator";
    const resolvedMailLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : creator?.preferredLocale);
    const tMail = getSettingsApiCopy(resolvedMailLocale);

    if (testOnly) {
      const recipient = creator?.email || session.user.email;
      if (!recipient) {
        return NextResponse.json({ success: false, error: tMail.noTestEmail }, { status: 400 });
      }

      const mailCopy = getMailerStrings(resolvedMailLocale);
      const html = buildBroadcastHtml({ creatorName, subject, content, isTest: true, locale: resolvedMailLocale });
      await sendTransactionalEmail({
        to: recipient,
        subject: `[${mailCopy.broadcastTestLabel}] ${subject}`,
        html,
        text: content,
      });

      return NextResponse.json({
        success: true,
        message: tMail.testSentOk(recipient),
      });
    }

    const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
    const result = await dispatchCreatorNewsletterBroadcast({
      creatorId: session.user.id,
      creatorName,
      creatorSlug: creator?.username || session.user.id,
      baseUrl,
      subject,
      content,
      resumeBroadcastId,
      locale: resolvedMailLocale,
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Broadcast dispatch error:", error);
    return NextResponse.json({ success: false, error: t.broadcastSendErr }, { status: 500 });
  }
}
