import { AffiliateProgramSettingsCard } from "@/features/affiliate";
import { AffiliateLinksManager } from "@/features/affiliate";

export default function DashboardAffiliatePage() {
  return (
    <div className="space-y-6">
      <AffiliateProgramSettingsCard />
      <AffiliateLinksManager />
    </div>
  );
}
