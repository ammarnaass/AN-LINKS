import React, { Suspense } from "react";
import { StoreAndOrdersStudio } from "@/features/orders/components/StoreAndOrdersStudio";

export default function DashboardOrdersPage() {
  return (
    <Suspense fallback={<div className="h-48 rounded-2xl bg-surface-container-low animate-pulse" />}>
      <StoreAndOrdersStudio />
    </Suspense>
  );
}
