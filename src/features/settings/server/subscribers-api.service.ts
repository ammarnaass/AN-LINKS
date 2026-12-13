import { prisma } from "@/shared/db";
import { escapeCsvCell } from "@/shared/utils/csv";
import type { Locale } from "@/shared/i18n/types/i18n.types";

const SUB_CSV = {
  ar: { header: "البريد الإلكتروني,الاسم,المصدر,الحالة,تاريخ الاشتراك", fallbackName: "مشترك" },
  en: { header: "Email,Name,Source,Status,Subscribed At", fallbackName: "Subscriber" },
  fr: { header: "E-mail,Nom,Source,Statut,Date d'inscription", fallbackName: "Abonné" },
} as const;

/** Fetch filtered creator subscribers and either format UTF-8 CSV or return JSON stats. */
export async function listCreatorSubscribersView(params: {
  creatorId: string;
  query: string;
  statusFilter: string | undefined;
  format: string | null;
  locale: Locale;
}) {
  const { creatorId, query, statusFilter, format, locale } = params;
  const where: {
    creatorId: string;
    status?: string;
    OR?: Array<{ email?: { contains: string; mode: "insensitive" }; name?: { contains: string; mode: "insensitive" } }>;
  } = { creatorId };

  if (statusFilter === "ACTIVE" || statusFilter === "UNSUBSCRIBED") where.status = statusFilter;
  if (query) {
    where.OR = [
      { email: { contains: query, mode: "insensitive" } },
      { name: { contains: query, mode: "insensitive" } },
    ];
  }

  const subscribers = await prisma.creatorSubscriber.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  if (format === "csv") {
    const csvCopy = SUB_CSV[locale];
    const rows = subscribers.map((sub) =>
      [
        escapeCsvCell(sub.email),
        escapeCsvCell(sub.name || csvCopy.fallbackName),
        escapeCsvCell(sub.source || "bio_page"),
        escapeCsvCell(sub.status || "ACTIVE"),
        escapeCsvCell(sub.createdAt.toISOString()),
      ].join(",")
    );
    return { csvContent: `\uFEFF${[csvCopy.header, ...rows].join("\n")}` };
  }

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [total, active, unsubscribed, thisMonth] = await Promise.all([
    prisma.creatorSubscriber.count({ where: { creatorId } }),
    prisma.creatorSubscriber.count({ where: { creatorId, status: "ACTIVE" } }),
    prisma.creatorSubscriber.count({ where: { creatorId, status: "UNSUBSCRIBED" } }),
    prisma.creatorSubscriber.count({ where: { creatorId, createdAt: { gte: startOfMonth } } }),
  ]);

  return { subscribers, stats: { total, active, unsubscribed, thisMonth } };
}

/** Add or reactivate a manual newsletter subscriber for the authenticated creator. */
export async function upsertManualCreatorSubscriber(creatorId: string, email: string, name: string | null) {
  return prisma.creatorSubscriber.upsert({
    where: { creatorId_email: { creatorId, email } },
    update: { name: name || undefined, status: "ACTIVE" },
    create: { creatorId, email, name, source: "manual", status: "ACTIVE" },
  });
}

/** Update ACTIVE/UNSUBSCRIBED status of a subscriber owned by the creator. */
export async function updateCreatorSubscriberStatus(
  id: string,
  creatorId: string,
  status: "ACTIVE" | "UNSUBSCRIBED"
) {
  const existing = await prisma.creatorSubscriber.findFirst({ where: { id, creatorId } });
  if (!existing) return null;
  return prisma.creatorSubscriber.update({ where: { id }, data: { status } });
}

/** Delete a subscriber owned by the creator. */
export async function deleteCreatorSubscriber(id: string, creatorId: string): Promise<boolean> {
  const existing = await prisma.creatorSubscriber.findFirst({ where: { id, creatorId } });
  if (!existing) return false;
  await prisma.creatorSubscriber.delete({ where: { id } });
  return true;
}
