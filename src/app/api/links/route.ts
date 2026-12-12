import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import type { BatchReorderInput, CreateLinkInput } from "@/features/links";
import {
  batchReorderLinksAndSocials,
  createLinkForUser,
  getUserLinksAndSocials,
} from "@/features/links/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const { links, socials } = await getUserLinksAndSocials(session.user.id);
    return NextResponse.json({ success: true, links, socials });
  } catch (error) {
    console.error("Fetch links error:", error);
    return NextResponse.json({ success: false, error: t.linksFetchErr }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const body: CreateLinkInput = await request.json();
    const res = await createLinkForUser(session.user.id, body, locale);
    if (!res.ok) return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    return NextResponse.json({ success: true, link: res.link }, { status: 201 });
  } catch (error) {
    console.error("Create link error:", error);
    return NextResponse.json({ success: false, error: t.linkCreateErr }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const body: BatchReorderInput = await request.json();
    const res = await batchReorderLinksAndSocials(session.user.id, body, locale);
    if (!res.ok) return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    return NextResponse.json({ success: true, message: res.message, ...(res.socials ? { socials: res.socials } : {}) });
  } catch (error) {
    console.error("Batch update links error:", error);
    return NextResponse.json({ success: false, error: t.linksOrderErr }, { status: 500 });
  }
}
