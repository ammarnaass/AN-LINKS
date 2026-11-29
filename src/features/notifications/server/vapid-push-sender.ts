import crypto from "node:crypto";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject?: string;
}

export interface PushTargetSubscription {
  endpoint: string;
  p256dhKey: string;
  authKey: string;
}

function hkdf(ikm: Buffer, salt: Buffer, info: Buffer, length: number): Buffer {
  return Buffer.from(crypto.hkdfSync("sha256", ikm, salt, info, length));
}

export function buildVapidAuthHeader(endpoint: string, cfg: VapidConfig): string {
  const origin = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const headerB64 = Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })).toString("base64url");
  const payloadB64 = Buffer.from(
    JSON.stringify({ aud: origin, exp, sub: cfg.subject || "mailto:support@anlinks.dev" })
  ).toString("base64url");

  const unsigned = `${headerB64}.${payloadB64}`;
  const rawPub = Buffer.from(cfg.publicKey, "base64url");
  const x = rawPub.subarray(1, 33).toString("base64url");
  const y = rawPub.subarray(33, 65).toString("base64url");

  const privateKeyObj = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", x, y, d: cfg.privateKey },
    format: "jwk",
  });

  const sig = crypto.sign("sha256", Buffer.from(unsigned), {
    key: privateKeyObj,
    dsaEncoding: "ieee-p1363",
  });

  return `vapid t=${unsigned}.${sig.toString("base64url")}, k=${cfg.publicKey}`;
}

export function encryptWebPushPayload(
  plaintext: string,
  p256dhKey: string,
  authKey: string
): Buffer {
  const clientPub = Buffer.from(p256dhKey, "base64url");
  const authSecret = Buffer.from(authKey, "base64url");

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const serverPub = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(clientPub);

  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    clientPub,
    serverPub,
  ]);
  const ikm = hkdf(sharedSecret, authSecret, keyInfo, 32);

  const salt = crypto.randomBytes(16);
  const cek = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12);

  const padded = Buffer.concat([Buffer.from(plaintext, "utf8"), Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([serverPub.length]);

  return Buffer.concat([salt, rsBuf, idLenBuf, serverPub, encrypted]);
}

export async function sendSignedWebPush(
  sub: PushTargetSubscription,
  payloadJson: string,
  vapid: VapidConfig
): Promise<{ ok: boolean; status: number }> {
  const authHeader = buildVapidAuthHeader(sub.endpoint, vapid);
  const body = encryptWebPushPayload(payloadJson, sub.p256dhKey, sub.authKey);

  const res = await fetch(sub.endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: authHeader,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
    },
    body: new Uint8Array(body),
  });

  return { ok: res.ok, status: res.status };
}
