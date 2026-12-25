import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  createCurriculumEntry,
  deleteCurriculumEntry,
  listCurriculumForCreator,
  updateCurriculumEntry,
  type CurriculumRequestBody,
} from "@/features/courses/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

type RouteContext = { params: Promise<{ productId: string }> };

async function requireUserId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id || null;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  try {
    const { productId } = await params;
    const outcome = await listCurriculumForCreator(userId, productId);
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Courses curriculum error", resolveApiLocale(req));
  }
}

export async function POST(req: NextRequest, { params }: RouteContext) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  try {
    const { productId } = await params;
    const body = (await req.json().catch(() => ({}))) as CurriculumRequestBody;
    const outcome = await createCurriculumEntry(userId, productId, body);
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Courses curriculum error", resolveApiLocale(req));
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  try {
    const { productId } = await params;
    const body = (await req.json().catch(() => ({}))) as CurriculumRequestBody;
    const outcome = await updateCurriculumEntry(userId, productId, body);
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Courses curriculum error", resolveApiLocale(req));
  }
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  try {
    const { productId } = await params;
    const lessonId = req.nextUrl.searchParams.get("lessonId")?.trim();
    const moduleId = req.nextUrl.searchParams.get("moduleId") || "";
    const outcome = await deleteCurriculumEntry(userId, productId, { lessonId, moduleId });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Courses curriculum error", resolveApiLocale(req));
  }
}
