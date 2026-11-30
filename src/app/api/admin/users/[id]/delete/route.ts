import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { executeAccountDeletion } from "@/features/admin/services/admin.service";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const { id } = await params;
  const res = await executeAccountDeletion(id, guard.user.id);
  if (!res.ok) {
    return NextResponse.json({ success: false, error: res.error }, { status: res.status });
  }
  return NextResponse.json({ success: true, deletedUsername: res.deletedUsername }, { status: 200 });
}
