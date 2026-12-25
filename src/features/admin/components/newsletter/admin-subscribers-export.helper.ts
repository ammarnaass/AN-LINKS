import type { AdminSubscriberItem } from "../../types/admin-ops.types";

export type SubscriberStatusFilter = "ALL" | "ACTIVE" | "UNSUBSCRIBED";

export function filterAdminSubscribers(
  subscribers: AdminSubscriberItem[],
  search: string,
  statusFilter: SubscriberStatusFilter
): AdminSubscriberItem[] {
  return subscribers.filter((s) => {
    const matchSearch =
      s.email.toLowerCase().includes(search.toLowerCase()) ||
      (s.name && s.name.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === "ALL" ? true : s.status === statusFilter;
    return matchSearch && matchStatus;
  });
}

export function exportAdminSubscribersCsv(rowsInput: AdminSubscriberItem[]): void {
  const safeCell = (val: unknown) => {
    const s = String(val ?? "");
    const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${guarded.replace(/"/g, '""')}"`;
  };
  const headers = "ID,Email,Name,CreatorId,Status,CreatedAt\n";
  const rows = rowsInput
    .map((s) => [s.id, s.email, s.name || "", s.creatorId, s.status, s.createdAt].map(safeCell).join(","))
    .join("\n");
  const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `platform_subscribers_${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
