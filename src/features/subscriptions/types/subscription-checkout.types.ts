import type {
  AppliedCoupon,
  CurrencyOption,
  LiveSubscriptionPlan,
  PricingBreakdown,
  PublicGatewayOption,
} from "../utils/pricing-calculator";

export interface UseSubscriptionCheckoutOptions {
  planSlug: string;
  initialYearly?: boolean;
  initialLivePlans?: LiveSubscriptionPlan[];
  initialCurrencyCode?: string;
  initialVatRate?: number;
  locale?: string;
}

export interface UseSubscriptionCheckoutResult {
  isYearly: boolean;
  setIsYearly: (val: boolean) => void;
  selectedGateway: string;
  setSelectedGateway: (gw: string) => void;
  liveGateways?: PublicGatewayOption[];
  livePlans?: LiveSubscriptionPlan[];
  selectedCurrencyCode: string;
  setSelectedCurrencyCode: (code: string) => void;
  liveCurrencies: CurrencyOption[];
  activeCurrency: CurrencyOption;
  couponCode: string;
  setCouponCode: (code: string) => void;
  appliedCoupon: AppliedCoupon | null;
  couponStatusMsg: string | null;
  isValidatingCoupon: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  isSuccess: boolean;
  setIsSuccess: (val: boolean) => void;
  monthlySubtotal: number;
  yearlyMonthlyEquiv: number;
  breakdown: PricingBreakdown;
  handleValidateCoupon: () => Promise<void>;
  handleCheckout: () => Promise<void>;
}
