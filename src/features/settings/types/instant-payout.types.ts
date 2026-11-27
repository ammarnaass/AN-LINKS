export interface SarieTransferRequest {
  payoutId: string;
  beneficiaryIban: string;
  beneficiaryName: string;
  bankCode: string;
  bankName: string;
  amount: number;
  currency: "SAR";
  purposeCode?: "SALA" | "COMM";
}

export interface SarieTransferResponse {
  success: boolean;
  ackCode: string;
  txRef: string;
  executionTime: string;
  status: "SETTLED" | "FAILED" | "PENDING_CLEARING";
  error?: string;
  recipientIbanMasked?: string;
}

export interface InstantPayoutDTO {
  payoutId: string;
  userId: string;
  amount: number;
  currency: string;
  status: string;
  payoutRail: string;
  transferReference: string | null;
  sarieAckCode: string | null;
  sarieTxRef: string | null;
  sarieExecutionTime: string | null;
  processedAt: string | null;
}
