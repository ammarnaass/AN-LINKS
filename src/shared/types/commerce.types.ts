export interface OutOfStockBumpItem {
  id: string;
  creatorId?: string;
  amount: number;
  currency?: string | null;
  isSandbox: boolean;
  gatewayCode?: string | null;
  gatewayTxId?: string | null;
  clientReferenceId?: string | null;
}
