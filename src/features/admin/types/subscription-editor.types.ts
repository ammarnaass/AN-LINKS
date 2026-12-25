import type {
  AdminCurrencyItem,
  AdminSubscriptionPlanItem,
  AdminUserSubscriptionSummary,
} from "./financial.types";

export interface UserSubscriptionEditorTarget {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  subscription?: AdminUserSubscriptionSummary | null;
}

export interface UserSubscriptionEditorModalProps {
  isOpen: boolean;
  target: UserSubscriptionEditorTarget | null;
  plans: AdminSubscriptionPlanItem[];
  currencies?: AdminCurrencyItem[];
  onClose: () => void;
  onUpdated: (userId: string, nextSub: AdminUserSubscriptionSummary) => void;
}

export interface SubscriptionEditorFeedback {
  type: "success" | "error";
  text: string;
}

export type SubscriptionEditorMode = "GRANT" | "MANUAL_PAYMENT";
export type SubscriptionEditorCycle = "MONTHLY" | "YEARLY" | "LIFETIME" | "CUSTOM";
