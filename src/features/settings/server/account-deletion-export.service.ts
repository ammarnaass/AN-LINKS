import { prisma } from "@/shared/db";
import { verifyPassword } from "@/shared/lib/password";
import { escapeCsvCell } from "@/shared/utils/csv";
import { verifyTwoFactorCodeOrBackup } from "./two-factor.service";

/** Check if an account deletion request was recorded within the last 24 hours. */
export async function getRecentAccountDeletionRequest(userId: string) {
  return prisma.securityAuditLog.findFirst({
    where: {
      userId,
      eventType: "ACCOUNT_DELETION_REQUESTED",
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
}

/** Verify step-up credential (password / 2FA / username confirmation) and log deletion request. */
export async function submitAccountDeletionRequest(params: {
  userId: string;
  currentPassword: string;
  copy: {
    accountNotFound: string;
    deletePassReq: string;
    deletePassWrong: string;
    delete2faReq: string;
    deleteUsernameReq: string;
    deleteSavedOk: string;
  };
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { userId, currentPassword, copy } = params;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, username: true, passwordHash: true, twoFactorAuth: { select: { isEnabled: true } } },
  });
  if (!user) return { status: 404, body: { success: false, error: copy.accountNotFound } };

  if (user.passwordHash) {
    if (!currentPassword) return { status: 400, body: { success: false, error: copy.deletePassReq } };
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      return { status: 403, body: { success: false, error: copy.deletePassWrong } };
    }
  } else if (user.twoFactorAuth?.isEnabled) {
    if (!(await verifyTwoFactorCodeOrBackup(user.id, currentPassword))) {
      return { status: 403, body: { success: false, error: copy.delete2faReq } };
    }
  } else if (currentPassword.trim().toLowerCase() !== user.username.toLowerCase()) {
    return { status: 400, body: { success: false, error: copy.deleteUsernameReq } };
  }

  const recent = await prisma.securityAuditLog.findFirst({
    where: { userId: user.id, eventType: "ACCOUNT_DELETION_REQUESTED", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    select: { id: true },
  });
  if (!recent) {
    await prisma.securityAuditLog.create({
      data: { userId: user.id, eventType: "ACCOUNT_DELETION_REQUESTED", details: { username: user.username, requestedAt: new Date().toISOString() } },
    });
  }
  return { status: 200, body: { success: true, message: copy.deleteSavedOk } };
}

/** Export creator profile, links, and socials in JSON or UTF-8 BOM CSV format. */
export async function exportCreatorAccountData(userId: string, format: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      createdAt: true,
      profile: {
        select: {
          displayName: true, bio: true, avatarUrl: true, phone: true, location: true,
          seoIndexing: true, themeKey: true, accentColor: true, buttonStyle: true,
          borderRadius: true, font: true, backgroundType: true, customBackground: true,
          buttonShadow: true, socialPosition: true, cardStyle: true, layoutMode: true,
          bgOverlayOpacity: true, isPublished: true, customDomain: true, domainVerified: true,
          timezone: true, newsletterEnabled: true,
        },
      },
      links: { orderBy: { position: "asc" }, take: 500 },
      socials: { orderBy: { position: "asc" }, take: 100 },
    },
  });
  if (!user) return null;

  const dateStr = new Date().toISOString().split("T")[0];
  if (format === "csv") {
    const headers = ["Title", "URL", "Type", "Clicks", "Active", "Created At"];
    const rows = user.links.map((link) => [
      escapeCsvCell(link.title),
      escapeCsvCell(link.url),
      escapeCsvCell(link.type || "LINK"),
      escapeCsvCell(link.clicksCount || 0),
      escapeCsvCell(link.isActive ? "Yes" : "No"),
      escapeCsvCell(link.createdAt.toISOString()),
    ]);
    return {
      contentType: "text/csv; charset=utf-8",
      filename: `anlinks-${user.username}-${dateStr}.csv`,
      payload: "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"),
    };
  }

  return {
    contentType: "application/json; charset=utf-8",
    filename: `anlinks-${user.username}-${dateStr}.json`,
    payload: JSON.stringify(
      { exportDate: new Date().toISOString(), user: { id: user.id, email: user.email, username: user.username, createdAt: user.createdAt }, profile: user.profile, links: user.links, socials: user.socials },
      null,
      2
    ),
  };
}
