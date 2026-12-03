import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { executeAccountDeletion } from "@/features/admin/services/admin.service";
import { enforceSameOrigin } from "@/shared/lib/request-security";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const { id } = await params;
  const res = await executeAccountDeletion(id, guard.user.id);
  if (!res.ok) {
    return NextResponse.json({ success: false, error: res.error }, { status: res.status });
  }
  return NextResponse.json({ success: true, deletedUsername: res.deletedUsername }, { status: 200 });
}
