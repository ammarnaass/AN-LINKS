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

export interface PinnedGetResult extends PinnedFetchResult {
  body?: string;
}

type PinnedTargetResult =
  | { ok: true; parsed: URL; cleanHost: string; pinnedIp: string; pinnedFamily: 4 | 6 }
  | { ok: false; error: string };

async function resolveAndPinTarget(urlStr: string): Promise<PinnedTargetResult> {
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

function buildPinnedLookup(pinnedIp: string, pinnedFamily: 4 | 6): http.RequestOptions["lookup"] {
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
  const target = await resolveAndPinTarget(params.url);
  if (!target.ok) {
    return { ok: false, status: 0, error: target.error };
  }

  const isHttps = target.parsed.protocol === "https:";
  const transport = isHttps ? https : http;
  const timeoutMs = params.timeoutMs ?? 4000;

  return new Promise<PinnedFetchResult>((resolve) => {
    const req = transport.request(
      {
        protocol: target.parsed.protocol,
        hostname: target.cleanHost,
        port: target.parsed.port || (isHttps ? 443 : 80),
        path: `${target.parsed.pathname}${target.parsed.search}`,
        method: "POST",
        headers: {
          ...params.headers,
          "Content-Length": String(Buffer.byteLength(params.body)),
        },
        timeout: timeoutMs,
        lookup: buildPinnedLookup(target.pinnedIp, target.pinnedFamily),
      },
      (res) => {
        res.resume();
        const code = res.statusCode ?? 0;
        resolve({
          ok: code >= 200 && code < 300,
          status: code,
          error: code >= 200 && code < 300 ? undefined : `HTTP_${code}`,
        });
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

/**
 * Executes a DNS-pinned GET request (no redirects) and caps streamed response bytes.
 */
export async function safePinnedWebhookGet(params: {
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
}): Promise<PinnedGetResult> {
  const target = await resolveAndPinTarget(params.url);
  if (!target.ok) {
    return { ok: false, status: 0, error: target.error };
  }

  const isHttps = target.parsed.protocol === "https:";
  const transport = isHttps ? https : http;
  const timeoutMs = params.timeoutMs ?? 2500;
  const maxBytes = params.maxBytes ?? 48_000;

  return new Promise<PinnedGetResult>((resolve) => {
    let settled = false;
    const finish = (result: PinnedGetResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const req = transport.request(
      {
        protocol: target.parsed.protocol,
        hostname: target.cleanHost,
        port: target.parsed.port || (isHttps ? 443 : 80),
        path: `${target.parsed.pathname}${target.parsed.search}`,
        method: "GET",
        headers: params.headers,
        timeout: timeoutMs,
        lookup: buildPinnedLookup(target.pinnedIp, target.pinnedFamily),
      },
      (res) => {
        const code = res.statusCode ?? 0;
        if (code < 200 || code >= 300) {
          res.resume();
          finish({ ok: false, status: code, error: `HTTP_${code}` });
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;

        res.on("data", (chunk: Buffer | string) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          const remaining = maxBytes - received;
          if (remaining <= 0) {
            res.destroy();
            finish({ ok: true, status: code, body: Buffer.concat(chunks).toString("utf8") });
            return;
          }
          if (buf.length >= remaining) {
            chunks.push(buf.subarray(0, remaining));
            received += remaining;
            res.destroy();
            finish({ ok: true, status: code, body: Buffer.concat(chunks).toString("utf8") });
            return;
          }
          chunks.push(buf);
          received += buf.length;
        });

        res.on("end", () => {
          finish({ ok: true, status: code, body: Buffer.concat(chunks).toString("utf8") });
        });
        res.on("close", () => {
          finish({ ok: true, status: code, body: Buffer.concat(chunks).toString("utf8") });
        });
        res.on("error", (err) => {
          finish({ ok: false, status: code, error: err?.message || "READ_FAILED" });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("FETCH_TIMEOUT"));
    });
    req.on("error", (err) => {
      finish({ ok: false, status: 0, error: err?.message || "FETCH_FAILED" });
    });
    req.end();
  });
}
