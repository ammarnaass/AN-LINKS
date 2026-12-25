import type { NextRequest } from "next/server";
import { handleNextAuthRequest, type NextAuthRouteContext } from "@/features/auth/server";

export async function GET(req: NextRequest, context: NextAuthRouteContext) {
  return handleNextAuthRequest(req, context);
}

export async function POST(req: NextRequest, context: NextAuthRouteContext) {
  return handleNextAuthRequest(req, context);
}
