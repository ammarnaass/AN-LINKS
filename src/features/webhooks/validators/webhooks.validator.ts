import dns from "node:dns/promises";
import net from "node:net";

const PRIVATE_HOSTNAME_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^(0x[0-9a-f]+|0[0-7]+|\d+)$/i, // Single numeric/octal/hex encoded IP
];

function isPrivateIpv4Parts(a: number, b: number): boolean {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function isPrivateIpv4FromHextets(hi: number, lo: number): boolean {
  return isPrivateIpv4Parts((hi >> 8) & 0xff, hi & 0xff) && lo >= 0;
}

function parseIpv6Hextets(rawIp: string): number[] | null {
  const noZone = rawIp.split("%")[0].trim().toLowerCase();
  if (!noZone || !net.isIPv6(noZone)) return null;

  const doubleColonParts = noZone.split("::");
  if (doubleColonParts.length > 2) return null;

  const expandGroupTokens = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(":");
    const result: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.includes(".")) {
        if (i !== tokens.length - 1 || !net.isIPv4(token)) return null;
        const octets = token.split(".").map(Number);
        result.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        result.push(parseInt(token, 16));
      }
    }
    return result;
  };

  const left = expandGroupTokens(doubleColonParts[0]);
  if (!left) return null;

  if (doubleColonParts.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = expandGroupTokens(doubleColonParts[1]);
  if (!right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...Array<number>(missing).fill(0), ...right];
}

function isPrivateOrLocalIpv6(ip: string): boolean {
  const hextets = parseIpv6Hextets(ip);
  if (!hextets) return true;

  const isUnspecified = hextets.every((h) => h === 0);
  if (isUnspecified) return true;

  const isLoopback = hextets.slice(0, 7).every((h) => h === 0) && hextets[7] === 1;
  if (isLoopback) return true;

  const isIpv4Mapped = hextets.slice(0, 5).every((h) => h === 0) && hextets[5] === 0xffff;
  if (isIpv4Mapped) return isPrivateIpv4FromHextets(hextets[6], hextets[7]);

  const isIpv4Compatible = hextets.slice(0, 6).every((h) => h === 0);
  if (isIpv4Compatible) return isPrivateIpv4FromHextets(hextets[6], hextets[7]);

  const isNat64 =
    hextets[0] === 0x0064 &&
    hextets[1] === 0xff9b &&
    hextets.slice(2, 6).every((h) => h === 0);
  if (isNat64) return isPrivateIpv4FromHextets(hextets[6], hextets[7]);

  if ((hextets[0] & 0xfe00) === 0xfc00) return true; // ULA fc00::/7
  if ((hextets[0] & 0xffc0) === 0xfe80) return true; // Link-local fe80::/10
  if ((hextets[0] & 0xff00) === 0xff00) return true; // Multicast ff00::/8

  return false;
}

export function isPrivateOrLocalIp(hostname: string): boolean {
  const cleanHost = hostname.replace(/^\[|\]$/g, "").trim().toLowerCase();
  if (!cleanHost) return true;
  if (net.isIPv4(cleanHost)) {
    const [a, b] = cleanHost.split(".").map(Number);
    return isPrivateIpv4Parts(a, b);
  }
  if (cleanHost.includes(":")) {
    return isPrivateOrLocalIpv6(cleanHost);
  }
  return PRIVATE_HOSTNAME_PATTERNS.some((pattern) => pattern.test(cleanHost));
}

export function validateWebhookUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return false;
    }
    if (url.username || url.password) {
      return false;
    }
    if (isPrivateOrLocalIp(url.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function assertSafeWebhookUrl(
  urlStr: string
): Promise<{ ok: boolean; error?: string }> {
  if (!validateWebhookUrl(urlStr)) {
    return {
      ok: false,
      error: "يجب تقديم رابط ويب صالح وآمن (غير محلي أو خاص)",
    };
  }
  try {
    const parsed = new URL(urlStr);
    const cleanHost = parsed.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(cleanHost)) {
      return isPrivateOrLocalIp(cleanHost)
        ? { ok: false, error: "محظور الاتصال بعناوين IP خاصة أو داخلية" }
        : { ok: true };
    }
    const resolved = await dns.lookup(cleanHost, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrLocalIp(entry.address))) {
      return {
        ok: false,
        error: "اسم النطاق يوجّه إلى عنوان شبكة داخلية أو محجوبة",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "تعذر التحقق من عنوان DNS الخاص بالرابط الخارجي",
    };
  }
}

export interface WebhookEndpointValidationResult {
  isValid: boolean;
  error?: string;
}

export function validateWebhookEndpointInput(input: {
  url: string;
  events: string[];
}): WebhookEndpointValidationResult {
  if (!input.url || !validateWebhookUrl(input.url)) {
    return {
      isValid: false,
      error: "يجب تقديم رابط ويب صالح وآمن (غير محلي أو خاص)",
    };
  }

  if (!Array.isArray(input.events) || input.events.length === 0) {
    return {
      isValid: false,
      error: "يجب تحديد حدث واحد على الأقل",
    };
  }

  return { isValid: true };
}
