export interface MappablePhoneLinkInput {
  id: string;
  title: string;
  url: string;
  isActive: boolean;
  isArchived?: boolean;
  isPinned?: boolean;
  position: number;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  pinCode?: string | null;
  isSensitive?: boolean;
  thumbnailUrl?: string | null;
  customBgColor?: string | null;
  customTextColor?: string | null;
  customBorderColor?: string | null;
  customShadow?: string | null;
  bentoSpan?: string | null;
  type?: string;
}

export function mapLinksToPhonePreview<T extends MappablePhoneLinkInput>(links: T[]) {
  return links.map((l) => ({
    id: l.id,
    title: l.title,
    url: l.pinCode ? "" : l.url,
    isActive: l.isActive,
    isArchived: Boolean(l.isArchived),
    isPinned: Boolean(l.isPinned),
    position: l.position,
    scheduledStart: l.scheduledStart,
    scheduledEnd: l.scheduledEnd,
    hasPin: Boolean(l.pinCode),
    isSensitive: Boolean(l.isSensitive),
    thumbnailUrl: l.thumbnailUrl,
    customBgColor: l.customBgColor,
    customTextColor: l.customTextColor,
    customBorderColor: l.customBorderColor,
    customShadow: l.customShadow,
    bentoSpan: l.bentoSpan,
    type: l.type,
  }));
}
