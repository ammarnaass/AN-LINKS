import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/shared/db";
import { renderBlueprintHtmlGuide } from "@/features/ai/server/pdf-synthesizer";
import { ProductBlueprintDTO } from "@/features/ai/types/ai-product-copilot.types";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const product = await prisma.digitalProduct.findUnique({
    where: { id },
    select: { id: true, creatorId: true, title: true, isActive: true, aiBlueprint: true },
  });

  if (!product || !product.aiBlueprint) {
    return NextResponse.json({ success: false, error: "الدليل الرقمي غير متوفر" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!product.isActive && session?.user?.id !== product.creatorId) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 403 });
  }

  const creator = await prisma.user.findUnique({
    where: { id: product.creatorId },
    select: { username: true, profile: { select: { displayName: true } } },
  });

  const blueprint = product.aiBlueprint as unknown as ProductBlueprintDTO;
  const html = renderBlueprintHtmlGuide(
    blueprint,
    creator?.profile?.displayName || creator?.username || "AN LINKS"
  );

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
