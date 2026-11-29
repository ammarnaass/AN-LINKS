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

describe("PWA Mobile Web Push Hub", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("registerPushSubscription", () => {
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
        userAgent: "Mozilla/5.0",
        createdAt: new Date(),
        updatedAt: new Date(),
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
  });

  describe("removePushSubscription", () => {
    it("deletes subscription matching endpoint and userId", async () => {
      vi.mocked(prisma.webPushSubscription.deleteMany).mockResolvedValueOnce({ count: 1 } as any);

      await removePushSubscription("https://endpoint.com/token", "usr_1");

      expect(prisma.webPushSubscription.deleteMany).toHaveBeenCalledWith({
        where: {
          endpoint: "https://endpoint.com/token",
          userId: "usr_1",
        },
      });
    });
  });

  describe("dispatchWebPushNotification", () => {
    it("returns zero counts when user has no active subscriptions", async () => {
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([]);

      const result = await dispatchWebPushNotification("usr_empty", {
        title: "تنبيه",
        body: "تجربة",
      });

      expect(result.sent).toBe(0);
      expect(result.pruned).toBe(0);
    });

    it("dispatches notifications to all registered device endpoints", async () => {
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://endpoint.com/1" },
        { id: "sub_2", endpoint: "https://endpoint.com/2" },
      ] as any);

      const result = await dispatchWebPushNotification("usr_active", {
        title: "مبيعة جديدة",
        body: "تم الشراء بنجاح",
      });

      expect(result.sent).toBe(2);
      expect(result.pruned).toBe(0);
    });
  });

  describe("Event Notification Formatters", () => {
    it("formats and triggers notifyNewSale", async () => {
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://endpoint.com/1" },
      ] as any);

      const res = await notifyNewSale("usr_seller", {
        productTitle: "دليل الصكوك",
        amount: 250,
        orderId: "ord_999",
      });

      expect(res.sent).toBe(1);
    });

    it("formats and triggers notifyNewBooking", async () => {
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://endpoint.com/1" },
      ] as any);

      const res = await notifyNewBooking("usr_consultant", {
        clientName: "فهد",
        serviceTitle: "استشارة تقنية",
        bookingId: "bk_888",
      });

      expect(res.sent).toBe(1);
    });

    it("formats and triggers notifyNewAffiliateCommission", async () => {
      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_1", endpoint: "https://endpoint.com/1" },
      ] as any);

      const res = await notifyNewAffiliateCommission("usr_affiliate", {
        amount: 50,
        linkCode: "SAUDI20",
      });

      expect(res.sent).toBe(1);
    });
  });

  describe("VAPID RFC-8291 Signed Push & 410 Pruning", () => {
    const origPub = process.env.VAPID_PUBLIC_KEY;
    const origPriv = process.env.VAPID_PRIVATE_KEY;

    afterEach(() => {
      process.env.VAPID_PUBLIC_KEY = origPub;
      process.env.VAPID_PRIVATE_KEY = origPriv;
      vi.restoreAllMocks();
    });

    it("sends encrypted aes128gcm payload with VAPID header and prunes 410 Gone endpoints", async () => {
      const serverKeys = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
      const pubJwk = serverKeys.publicKey.export({ format: "jwk" });
      const privJwk = serverKeys.privateKey.export({ format: "jwk" });
      const serverRawPub = Buffer.concat([
        Buffer.from([0x04]),
        Buffer.from(pubJwk.x!, "base64url"),
        Buffer.from(pubJwk.y!, "base64url"),
      ]);
      process.env.VAPID_PUBLIC_KEY = serverRawPub.toString("base64url");
      process.env.VAPID_PRIVATE_KEY = privJwk.d!;

      const clientEcdh = crypto.createECDH("prime256v1");
      clientEcdh.generateKeys();
      const clientP256dh = clientEcdh.getPublicKey().toString("base64url");
      const clientAuth = crypto.randomBytes(16).toString("base64url");

      vi.mocked(prisma.webPushSubscription.findMany).mockResolvedValueOnce([
        { id: "sub_ok", endpoint: "https://push.example/ok", p256dhKey: clientP256dh, authKey: clientAuth },
        { id: "sub_gone", endpoint: "https://push.example/gone", p256dhKey: clientP256dh, authKey: clientAuth },
      ] as any);
      vi.mocked(prisma.webPushSubscription.delete).mockResolvedValueOnce({} as any);

      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(null, { status: 201 }))
        .mockResolvedValueOnce(new Response(null, { status: 410 }));

      const res = await dispatchWebPushNotification("usr_1", {
        title: "مبيعة حقيقية",
        body: "150 ر.س",
      });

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
