"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";

export function SubscriptionGatewayWarning({ isAr }: { isAr: boolean }) {
  return (
    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{isAr ? "تنبيه: للمستخدم اشتراك نشط عبر بوابة دفع؛ تسجيل دفعة يدوية سيستبدله في المنصة دون إلغاء التجديد التلقائي لدى المزود." : "Warning: User has an active gateway subscription; manual payment replaces local entitlement without canceling remote PSP recurring billing."}</span>
    </div>
  );
}
