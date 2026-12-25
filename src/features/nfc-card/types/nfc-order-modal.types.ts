import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcOrderDTO } from "./nfc-orders.types";

export interface UseNfcOrderModalParams {
  isOpen: boolean;
  cardId?: string;
  cardMaterial?: string;
  productConfig?: NfcProductConfig | null;
  initialReorder?: NfcOrderDTO | null;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}
