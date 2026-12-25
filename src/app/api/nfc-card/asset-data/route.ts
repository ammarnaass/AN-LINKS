import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { loadNfcAssetData } from "@/features/nfc-card/server";

/** Same-origin SSRF-guarded proxy hydrating NFC card photos/logos cleanly for 300 DPI export. */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawUrl = (request.nextUrl.searchParams.get("url") || "").trim();
  const asset = await loadNfcAssetData({ rawUrl, requestHost: request.nextUrl.hostname });
  if (!asset.ok) {
    return NextResponse.json({ error: asset.error }, { status: asset.status });
  }

  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: {
      "Content-Type": asset.contentType,
      "Content-Length": String(asset.byteLength),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
