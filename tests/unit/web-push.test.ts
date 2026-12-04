import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import {
  registerPushSubscription,
  removePushSubscription,
  dispatchWebPushNotification,
  notifyNewSale,
  notifyNewBooking,
  notifyNewAffiliateCommission,
} from "@/features/notifications/server/web-push.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    webPushSubscription: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      findMany: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

function makeTestSubscriptionPair() {
  const serverKeys = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pubJwk = serverKeys.publicKey.export({ format: "jwk" });
  const privJwk = serverKeys.privateKey.export({ format: "jwk" });
  const serverRawPub = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(pubJwk.x!, "base64url"),
    Buffer.from(pubJwk.y!, "base64url"),
  ]);
  const clientEcdh = crypto.createECDH("prime256v1");
  clientEcdh.generateKeys();
  return {
    vapidPublicKey: serverRawPub.toString("base64url"),
    vapidPrivateKey: privJwk.d!,
    p256dhKey: clientEcdh.getPublicKey().toString("base64url"),
    authKey: crypto.randomBytes(16).toString("base64url"),
  };
}

describe("PWA Mobile Web Push Hub", () => {
  const origPub = process.env.VAPID_PUBLIC_KEY;
  const origNextPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const origPriv = process.env.VAPID_PRIVATE_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.VAPID_PUBLIC_KEY = origPub;
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = origNextPub;
    process.env.VAPID_PRIVATE_KEY = origPriv;
    vi.restoreAllMocks();
  });

  describe("registerPushSubscription & removePushSubscription", () => {
    it("rejects incomplete subscription input", async () => {
      await expect(
        registerPushSubscription({
          userId: "usr_1",
          endpoint: "",
          keys: { p256dh: "", auth: "" },
        })
      ).rejects.toThrow("بيانات اشتراك الإشعارات غير مكتملة");
    });

    it("upserts valid push subscription in database", async () => {
      vi.mocked(prisma.webPushSubscription.upsert).mockResolvedValueOnce({
        id: "sub_123",
        userId: "usr_1",
        endpoint: "https://fcm.googleapis.com/fcm/send/sample_token",
        p256dhKey: "key_p256",
        authKey: "key_auth",
      } as any);

      const res = await registerPushSubscription({
        userId: "usr_1",
        endpoint: "https://fcm.googleapis.com/fcm/send/sample_token",
        keys: { p256dh: "key_p256", auth: "key_auth" },
        userAgent: "Mozilla/5.0",
      });

      expect(res.id).toBe("sub_123");
      expect(prisma.webPushSubscription.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { endpoint: "https://fcm.googleapis.com/fcm/send/sample_token" },
        })
      );
    });

    it("deletes subscription matching endpoint and userId", async () => {
      vi.mocked(prisma.webPushSubscription.deleteMany).mockResolvedValueOnce({ count: 1 } as any);
      await removePushSubscription("https://endpoint.com/token", "usr_1");
      expect(prisma.webPushSubscription.deleteMany).toHaveBeenCalledWith({
        where: { endpoint: "https://endpoint.com/token", userId: "usr_1" },
      });
    });
  });

  describe("dispatchWebPushNotification", () => {
    it("returns configured: false and sent: 0 without faking delivery when VAPID keys are missing", async () => {
      delete process.env.VAPID_PUBLIC_KEY;
      delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      delete process.env.VAPID_PRIVATE_KEY;

      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://push.example/1", p256dhKey: "k1", authKey: "a1" },
        { id: "sub_2", endpoint: "https://push.example/2", p256dhKey: "k2", authKey: "a2" },
      ] as any);

      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const result = await dispatchWebPushNotification("usr_unconfigured", {
        title: "تنبيه",
        body: "تجربة",
      });

      expect(result).toEqual({ configured: false, sent: 0, pruned: 0, failed: 0 });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("returns zero counts when user has no active subscriptions", async () => {
      const keys = makeTestSubscriptionPair();
      process.env.VAPID_PUBLIC_KEY = keys.vapidPublicKey;
      process.env.VAPID_PRIVATE_KEY = keys.vapidPrivateKey;
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([]);

      const result = await dispatchWebPushNotification("usr_empty", {
        title: "تنبيه",
        body: "تجربة",
      });

      expect(result.sent).toBe(0);
      expect(result.pruned).toBe(0);
      expect(result.configured).toBe(true);
    });

    it("dispatches notifications to all registered device endpoints when VAPID is configured", async () => {
      const keys = makeTestSubscriptionPair();
      process.env.VAPID_PUBLIC_KEY = keys.vapidPublicKey;
      process.env.VAPID_PRIVATE_KEY = keys.vapidPrivateKey;
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://push.example/1", p256dhKey: keys.p256dhKey, authKey: keys.authKey },
        { id: "sub_2", endpoint: "https://push.example/2", p256dhKey: keys.p256dhKey, authKey: keys.authKey },
      ] as any);
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(null, { status: 201 }))
        .mockResolvedValueOnce(new Response(null, { status: 201 }));

      const result = await dispatchWebPushNotification("usr_active", {
        title: "مبيعة جديدة",
        body: "تم الشراء بنجاح",
      });

      expect(result).toEqual({ configured: true, sent: 2, pruned: 0, failed: 0 });
    });
  });

  describe("Event Notification Formatters", () => {
    it("formats and triggers notifyNewSale, notifyNewBooking, and notifyNewAffiliateCommission", async () => {
      const keys = makeTestSubscriptionPair();
      process.env.VAPID_PUBLIC_KEY = keys.vapidPublicKey;
      process.env.VAPID_PRIVATE_KEY = keys.vapidPrivateKey;
      const sub = { id: "sub_1", endpoint: "https://push.example/1", p256dhKey: keys.p256dhKey, authKey: keys.authKey };

      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValue([sub] as any);
      vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status: 201 }));

      const sale = await notifyNewSale("usr_seller", { productTitle: "دليل الصكوك", amount: 250, orderId: "ord_999" });
      const booking = await notifyNewBooking("usr_consultant", { clientName: "فهد", serviceTitle: "استشارة تقنية", bookingId: "bk_888" });
      const aff = await notifyNewAffiliateCommission("usr_affiliate", { amount: 50, linkCode: "SAUDI20" });

      expect(sale.sent).toBe(1);
      expect(booking.sent).toBe(1);
      expect(aff.sent).toBe(1);
    });
  });

  describe("VAPID RFC-8291 Signed Push & 410 Pruning", () => {
    it("sends encrypted aes128gcm payload with VAPID header and prunes 410 Gone endpoints", async () => {
      const keys = makeTestSubscriptionPair();
      process.env.VAPID_PUBLIC_KEY = keys.vapidPublicKey;
      process.env.VAPID_PRIVATE_KEY = keys.vapidPrivateKey;

      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_ok", endpoint: "https://push.example/ok", p256dhKey: keys.p256dhKey, authKey: keys.authKey },
        { id: "sub_gone", endpoint: "https://push.example/gone", p256dhKey: keys.p256dhKey, authKey: keys.authKey },
      ] as any);
      vi.mocked(prisma.webPushSubscription.delete).mockResolvedValueOnce({} as any);

      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(null, { status: 201 }))
        .mockResolvedValueOnce(new Response(null, { status: 410 }));

      const res = await dispatchWebPushNotification("usr_1", { title: "مبيعة حقيقية", body: "150 ر.س" });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(fetchSpy.mock.calls[0][1]).toEqual(
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Encoding": "aes128gcm",
            Authorization: expect.stringMatching(/^vapid t=.*, k=/),
          }),
        })
      );
      expect(res.sent).toBe(1);
      expect(res.pruned).toBe(1);
      expect(prisma.webPushSubscription.delete).toHaveBeenCalledWith({ where: { id: "sub_gone" } });
    });
  });
});
