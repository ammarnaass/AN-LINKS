import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { buildBioSubscriberWelcomeEmailHtml } from "@/features/bio/server";
import { runInBackground } from "@/shared/lib/background-task";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_subscribe", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const reqLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : null);
    const t = getPublicApiCopy(reqLocale);
    const { username } = await params;
    if (!username) {
      return NextResponse.json({ success: false, error: t.usernameReq }, { status: 400 });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : null;
    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ success: false, error: t.invalidEmailReq }, { status: 400 });
    }

    const cleanUsername = username.toLowerCase().trim();
    const creator = await prisma.user.findUnique({
      where: { username: cleanUsername },
      select: {
        id: true,
        isSuspended: true,
        profile: {
          select: {
            newsletterEnabled: true,
            displayName: true,
            welcomeSubject: true,
            welcomeBody: true,
            welcomeGiftUrl: true,
          },
        },
      },
    });

    if (!creator || creator.isSuspended) {
      return NextResponse.json({ success: false, error: t.creatorMissing }, { status: 404 });
    }
    if (creator.profile && creator.profile.newsletterEnabled === false) {
      return NextResponse.json({ success: false, error: t.newsletterDisabled }, { status: 400 });
    }

    const subscriber = await prisma.creatorSubscriber.upsert({
      where: { creatorId_email: { creatorId: creator.id, email } },
      update: { name: name || undefined, status: "ACTIVE", preferredLocale: reqLocale },
      create: { creatorId: creator.id, email, name, source: "bio_page", preferredLocale: reqLocale, status: "ACTIVE" },
    });

    if (creator.profile?.welcomeSubject && creator.profile?.welcomeBody) {
      const subject = creator.profile.welcomeSubject;
      const html = buildBioSubscriberWelcomeEmailHtml({
        reqOrigin: request.nextUrl?.origin || new URL(request.url).origin,
        cleanUsername,
        creatorId: creator.id,
        displayName: creator.profile.displayName,
        email,
        welcomeBody: creator.profile.welcomeBody,
        welcomeGiftUrl: creator.profile.welcomeGiftUrl,
        locale: reqLocale,
      });
      await runInBackground(() => sendTransactionalEmail({ to: email, subject, html }));
    }

    await runInBackground(() =>
      upsertAudienceCustomer({ creatorId: creator.id, email, name, tag: "مشترك-نشرة" })
    );

    await Promise.allSettled([
      enqueueWebhookEvent({
        creatorId: creator.id,
        event: "lead.collected",
        payload: {
          subscriberId: subscriber.id,
          email: subscriber.email,
          name: subscriber.name,
          source: "bio_page",
          createdAt: subscriber.createdAt,
        },
      }).catch((err) => console.error("Webhook lead dispatch failed:", err)),
    ]);

    return NextResponse.json({ success: true, message: t.subscribedOk, subscriberId: subscriber.id });
  } catch (error) {
    console.error("Newsletter subscription error:", error);
    return NextResponse.json(
      { success: false, error: getPublicApiCopy(resolveApiLocale(request)).subscribeErr },
      { status: 500 }
    );
  }
}
