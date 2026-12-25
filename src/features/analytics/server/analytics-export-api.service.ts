import { escapeCsvCell } from "@/shared/utils/csv";
import type { getCsvExportCopy } from "@/shared/i18n/utils/api-messages";
import { fetchCreatorAnalyticsCsvRows } from "./user-analytics.service";
import { getNormalizedDate } from "./tracking.service";

type CsvExportCopy = ReturnType<typeof getCsvExportCopy>;

export type AnalyticsCsvOutcome =
  | { kind: "csv"; content: string }
  | { kind: "json"; status: number; payload: unknown };

/** Build a localized UTF-8 BOM analytics CSV export for views and link clicks. */
export async function buildAnalyticsCsvExport(params: {
  userId: string;
  rawRange: string | null;
  copy: CsvExportCopy;
}): Promise<AnalyticsCsvOutcome> {
  const { userId, rawRange: rawRangeParam, copy } = params;
  const rawRange = Number(rawRangeParam);
  const rangeDays = rawRange === 7 || rawRange === 14 ? rawRange : 30;
  const sinceDate = getNormalizedDate(new Date());
  sinceDate.setUTCDate(sinceDate.getUTCDate() - rangeDays);

  const exportData = await fetchCreatorAnalyticsCsvRows(userId, sinceDate);
  if (!exportData) {
    return { kind: "json", status: 404, payload: { success: false, error: copy.userNotFound } };
  }
  const { dailyViews, userLinks } = exportData;

  const lines: string[] = [];
  lines.push(copy.viewsHeader);
  for (const v of dailyViews) {
    lines.push([escapeCsvCell(v.date.toISOString().split("T")[0]), escapeCsvCell(v.views)].join(","));
  }

  lines.push("");
  lines.push(copy.linksHeader);
  for (const l of userLinks) {
    lines.push(
      [
        escapeCsvCell(l.title),
        escapeCsvCell(l.url),
        escapeCsvCell(l.clicksCount),
        escapeCsvCell(l.isActive ? copy.active : copy.hidden),
      ].join(",")
    );
  }

  return { kind: "csv", content: `\uFEFF${lines.join("\n")}` };
}
