import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getAdminUsersList } from "@/features/admin/services/admin.service";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get("search") || undefined;
  const statusParam = searchParams.get("status");
  const status =
    statusParam === "active" ||
    statusParam === "suspended" ||
    statusParam === "admin" ||
    statusParam === "pro" ||
    statusParam === "deletion_requested" ||
    statusParam === "deleted"
      ? statusParam
      : "all";
  const pageParam = searchParams.get("page");
  const pageSizeParam = searchParams.get("pageSize");
  const page = pageParam ? Number(pageParam) : undefined;
  const pageSize = pageSizeParam ? Number(pageSizeParam) : undefined;

  const users = await getAdminUsersList({ search, status, page, pageSize });
  return NextResponse.json(
    {
      success: true,
      users,
      pagination: {
        page: users.page,
        pageSize: users.pageSize,
        totalCount: users.totalCount,
        totalPages: users.totalPages,
      },
    },
    { status: 200 }
  );
}
