import dns from "node:dns/promises";
import http from "node:http";
import net from "node:net";
import { isPrivateOrLocalIp, validateWebhookUrl } from "../validators/webhooks.validator";

export interface PinnedFetchResult {
  ok: boolean;
  status: number;
  error?: string;
}

export interface PinnedGetResult extends PinnedFetchResult {
  body?: string;
}

export type PinnedTargetResult =
  | { ok: true; parsed: URL; cleanHost: string; pinnedIp: string; pinnedFamily: 4 | 6 }
  | { ok: false; error: string };

/** Validate URL, reject private/internal DNS/IP targets, and return socket-pinning metadata. */
export async function resolveAndPinTarget(urlStr: string): Promise<PinnedTargetResult> {
  if (!validateWebhookUrl(urlStr)) {
    return { ok: false, error: "BLOCKED_UNSAFE_URL" };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return { ok: false, error: "INVALID_URL" };
  }

  const cleanHost = parsed.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(cleanHost)) {
    if (isPrivateOrLocalIp(cleanHost)) {
      return { ok: false, error: "BLOCKED_PRIVATE_IP" };
    }
    return {
      ok: true,
      parsed,
      cleanHost,
      pinnedIp: cleanHost,
      pinnedFamily: net.isIPv6(cleanHost) ? 6 : 4,
    };
  }

  try {
    const resolved = await dns.lookup(cleanHost, { all: true });
    if (!resolved.length || resolved.some((r) => isPrivateOrLocalIp(r.address))) {
      return { ok: false, error: "BLOCKED_DNS_PRIVATE_TARGET" };
    }
    return {
      ok: true,
      parsed,
      cleanHost,
      pinnedIp: resolved[0].address,
      pinnedFamily: resolved[0].family === 6 ? 6 : 4,
    };
  } catch {
    return { ok: false, error: "DNS_RESOLUTION_FAILED" };
  }
}

/** Construct a custom Node lookup callback pinned strictly to the validated IP. */
export function buildPinnedLookup(pinnedIp: string, pinnedFamily: 4 | 6): http.RequestOptions["lookup"] {
  return (_host, opts, cb) => {
    if (opts && typeof opts === "object" && opts.all) {
      return (cb as unknown as (err: null, addresses: Array<{ address: string; family: number }>) => void)(
        null,
        [{ address: pinnedIp, family: pinnedFamily }]
      );
    }
    return cb(null, pinnedIp, pinnedFamily);
  };
}
