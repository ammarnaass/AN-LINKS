import { prisma } from "@/shared/db";

/** Persist an abuse/content report submitted for a creator bio page. */
export async function submitBioContentReport(params: {
  username: string;
  reason: string;
  details: string | null | undefined;
  reporterIp: string;
}) {
  return prisma.report.create({
    data: {
      username: params.username,
      reason: params.reason,
      details: params.details,
      reporterIp: params.reporterIp,
      status: "PENDING",
    },
  });
}
