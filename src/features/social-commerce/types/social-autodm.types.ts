export type SocialPlatform = "INSTAGRAM" | "TIKTOK" | "X";
export type AutoDmTargetType = "BIO" | "PRODUCT" | "SERVICE" | "CUSTOM_URL";

export interface CreateAutoDmRuleInput {
  platform?: SocialPlatform;
  triggerKeyword: string;
  replyMessage: string;
  targetType?: AutoDmTargetType;
  targetId?: string | null;
  customUrl?: string | null;
  isActive?: boolean;
}

export interface AutoDmRuleDTO {
  id: string;
  userId: string;
  platform: string;
  triggerKeyword: string;
  replyMessage: string;
  targetType: string;
  targetId: string | null;
  customUrl: string | null;
  isActive: boolean;
  triggerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DispatchAutoDmInput {
  userId: string;
  platform: SocialPlatform;
  commentText: string;
  commenterHandle: string;
  baseUrl?: string;
}

export interface DispatchAutoDmResult {
  matched: boolean;
  ruleId?: string;
  triggerKeyword?: string;
  messageSent?: string;
  status: "SENT" | "FAILED" | "SIMULATED" | "NO_MATCH";
  error?: string;
}
