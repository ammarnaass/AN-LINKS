import type { AdminCurrencyItem, UpdateCurrencyInput } from "./financial.types";

export interface CurrencyRateModalProps {
  isOpen: boolean;
  currency: AdminCurrencyItem | null;
  onClose: () => void;
  onSave: (code: string, input: UpdateCurrencyInput) => Promise<boolean>;
  isSaving?: boolean;
}

export interface CurrencyRateStatusMessage {
  type: "success" | "error";
  text: string;
}
