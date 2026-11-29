import { redirect } from "next/navigation";

export default function DashboardStoreRedirectPage() {
  redirect("/dashboard/orders?tab=products");
}
