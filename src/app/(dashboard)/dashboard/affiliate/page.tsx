import { AffiliateProgramSettingsCard } from "@/features/affiliate/components/AffiliateProgramSettingsCard";
import { AffiliateLinksManager } from "@/features/affiliate/components/AffiliateLinksManager";

export default function DashboardAffiliatePage() {
  return (
    <div className="space-y-6">
      <AffiliateProgramSettingsCard />
      <AffiliateLinksManager />
    </div>
  );
}
