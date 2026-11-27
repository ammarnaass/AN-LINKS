import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { isPrivateOrLocalIp, validateWebhookUrl } from "../validators/webhooks.validator";

export interface PinnedFetchResult {
  ok: boolean;
  status: number;
  error?: string;
}

/**
 * Resolves DNS once, rejects private/internal/CGNAT IPs, and pins the validated IP
 * directly onto the socket lookup hook to prevent TOCTOU DNS rebinding.
 */
export async function safePinnedWebhookPost(params: {
  url: string;
  body: string;
  headers: Record<string, string>;
  timeoutMs?: number;
}): Promise<PinnedFetchResult> {
  if (!validateWebhookUrl(params.url)) {
    return { ok: false, status: 0, error: "BLOCKED_UNSAFE_URL" };
  }

  let parsed: URL;
  try {
    parsed = new URL(params.url);
  } catch {
    return { ok: false, status: 0, error: "INVALID_URL" };
  }

  const cleanHost = parsed.hostname.replace(/^\[|\]$/g, "");
  let pinnedIp: string;
  let pinnedFamily: 4 | 6 = 4;

  if (net.isIP(cleanHost)) {
    if (isPrivateOrLocalIp(cleanHost)) {
      return { ok: false, status: 0, error: "BLOCKED_PRIVATE_IP" };
    }
    pinnedIp = cleanHost;
    pinnedFamily = net.isIPv6(cleanHost) ? 6 : 4;
  } else {
    try {
      const resolved = await dns.lookup(cleanHost, { all: true });
      if (!resolved.length || resolved.some((r) => isPrivateOrLocalIp(r.address))) {
        return { ok: false, status: 0, error: "BLOCKED_DNS_PRIVATE_TARGET" };
      }
      pinnedIp = resolved[0].address;
      pinnedFamily = resolved[0].family === 6 ? 6 : 4;
    } catch {
      return { ok: false, status: 0, error: "DNS_RESOLUTION_FAILED" };
    }
  }

  const isHttps = parsed.protocol === "https:";
  const transport = isHttps ? https : http;
  const timeoutMs = params.timeoutMs ?? 4000;

  return new Promise<PinnedFetchResult>((resolve) => {
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: cleanHost,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: "POST",
        headers: {
          ...params.headers,
          "Content-Length": String(Buffer.byteLength(params.body)),
        },
        timeout: timeoutMs,
        lookup: (_host, opts, cb) => {
          if (opts && typeof opts === "object" && opts.all) {
            return (cb as unknown as (err: null, addresses: Array<{ address: string; family: number }>) => void)(
              null,
              [{ address: pinnedIp, family: pinnedFamily }]
            );
          }
          return cb(null, pinnedIp, pinnedFamily);
        },
      },
      (res) => {
        res.resume();
        const code = res.statusCode ?? 0;
        resolve({ ok: code >= 200 && code < 300, status: code, error: code >= 200 && code < 300 ? undefined : `HTTP_${code}` });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("WEBHOOK_TIMEOUT"));
    });
    req.on("error", (err) => {
      resolve({ ok: false, status: 0, error: err?.message || "DISPATCH_FAILED" });
    });
    req.write(params.body);
    req.end();
  });
}
