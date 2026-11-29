import React from "react";
import { AudienceCrmStudio } from "@/features/crm/components/AudienceCrmStudio";

export const metadata = {
  title: "إدارة الجمهور والعملاء (CRM) | AN LINKS",
};

export default function CrmDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-on-surface">سجل الجمهور والعملاء الموحد (CRM)</h1>
        <p className="text-sm text-on-surface-variant">
          تتبع القيمة الدائمة لكل عميل (LTV)، المشترين، حاجزي الاستشارات، ومشتركي النشرة في مكان واحد.
        </p>
      </div>
      <AudienceCrmStudio />
    </div>
  );
}
