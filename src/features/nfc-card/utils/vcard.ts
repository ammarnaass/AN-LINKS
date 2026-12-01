export interface VCardInput {
  fullName: string;
  title?: string;
  company?: string;
  phone?: string;
  email?: string;
  profileUrl: string;
}

function escapeVCardText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

function stripVCardControlChars(value: string): string {
  return value.replace(/[\r\n\0]/g, "").trim();
}

function buildStructuredName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const firstName = escapeVCardText(parts[0]);
    const lastName = escapeVCardText(parts.slice(1).join(" "));
    return `${lastName};${firstName};;;`;
  }
  return `${escapeVCardText(fullName.trim())};;;;`;
}

/**
 * Generates an RFC 2426 / 6350 compatible vCard 3.0 payload for NFC / QR downloads.
 */
export function buildVCardPayload(input: VCardInput): string {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCardText(input.fullName)}`,
    `N:${buildStructuredName(input.fullName)}`,
  ];

  if (input.company?.trim()) {
    lines.push(`ORG:${escapeVCardText(input.company.trim())}`);
  }
  if (input.title?.trim()) {
    lines.push(`TITLE:${escapeVCardText(input.title.trim())}`);
  }
  if (input.phone?.trim()) {
    lines.push(`TEL;TYPE=CELL:${stripVCardControlChars(input.phone)}`);
  }
  if (input.email?.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${stripVCardControlChars(input.email)}`);
  }
  lines.push(`URL:${stripVCardControlChars(input.profileUrl)}`);
  lines.push("END:VCARD");

  return `${lines.join("\r\n")}\r\n`;
}
