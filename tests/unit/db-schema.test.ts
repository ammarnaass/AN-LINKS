import { describe, it, expect } from "vitest";
import { prisma } from "@/shared/db/prisma";
import fs from "fs";
import path from "path";

describe("Database Schema & Prisma Client Singleton", () => {
  it("should export a valid prisma client instance", () => {
    expect(prisma).toBeDefined();
    expect(typeof prisma).toBe("object");
  });

  it("should have all required model delegates on the prisma client", () => {
    expect(prisma.user).toBeDefined();
    expect(prisma.profile).toBeDefined();
    expect(prisma.link).toBeDefined();
    expect(prisma.socialLink).toBeDefined();
    expect(prisma.dailyLinkStat).toBeDefined();
    expect(prisma.dailyProfileStat).toBeDefined();
    expect(prisma.report).toBeDefined();
    expect(prisma.platform).toBeDefined();
    expect(prisma.linkClick).toBeDefined();
  });

  it("should have a valid schema.prisma file containing all required models", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    expect(fs.existsSync(schemaPath)).toBe(true);

    const schemaContent = fs.readFileSync(schemaPath, "utf-8");
    const requiredModels = [
      "model User",
      "model Profile",
      "model Link",
      "model SocialLink",
      "model DailyLinkStat",
      "model DailyProfileStat",
      "model Report",
      "model Platform",
      "model LinkClick",
    ];

    for (const model of requiredModels) {
      expect(schemaContent).toContain(model);
    }
  });

  it("should verify foreign keys and cascade rules in schema", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    const schemaContent = fs.readFileSync(schemaPath, "utf-8");

    expect(schemaContent).toContain("onDelete: Cascade");
    expect(schemaContent).toContain("@@index([userId, position])");
    expect(schemaContent).toContain("@@unique([linkId, date])");
    expect(schemaContent).toContain("@@unique([username, date])");
  });

  it("should verify role field with default USER in User model", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    const schemaContent = fs.readFileSync(schemaPath, "utf-8");
    expect(schemaContent).toContain('role          String       @default("USER")');
  });

  it("should enforce DigitalOrder indexes, CourseCertificate enrollmentId index, and DigitalProduct -> User relation", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    const schemaContent = fs.readFileSync(schemaPath, "utf-8");

    const extractModel = (name: string) => {
      const match = schemaContent.match(new RegExp(`model ${name} \\{[\\s\\S]*?\\n\\}`));
      return match?.[0] ?? "";
    };

    const userModel = extractModel("User");
    const digitalProductModel = extractModel("DigitalProduct");
    const digitalOrderModel = extractModel("DigitalOrder");
    const courseCertificateModel = extractModel("CourseCertificate");

    expect(digitalOrderModel).toContain("@@index([gatewayTxId])");
    expect(digitalOrderModel).toContain("@@index([buyerEmail, status])");
    expect(courseCertificateModel).toContain("@@index([enrollmentId])");
    expect(digitalProductModel).toMatch(
      /creator\s+User\s+@relation\(fields:\s*\[creatorId\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade\)/
    );
    expect(userModel).toMatch(/digitalProducts\s+DigitalProduct\[\]/);
  });

  it("should enforce AffiliateCommissionLog currency, composite indexes, creator cascade FKs, and AppointmentBooking affiliateCode", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    const schemaContent = fs.readFileSync(schemaPath, "utf-8");

    const extractModel = (name: string) => {
      const match = schemaContent.match(new RegExp(`model ${name} \\{[\\s\\S]*?\\n\\}`));
      return match?.[0] ?? "";
    };

    const userModel = extractModel("User");
    const affCommModel = extractModel("AffiliateCommissionLog");
    const invoiceModel = extractModel("FinancialInvoice");
    const outboxModel = extractModel("WebhookOutbox");
    const payoutModel = extractModel("PayoutRequest");
    const orderModel = extractModel("DigitalOrder");
    const subModel = extractModel("CreatorSubscriber");
    const broadcastModel = extractModel("NewsletterBroadcast");
    const bookingModel = extractModel("AppointmentBooking");

    expect(affCommModel).toMatch(/currency\s+String\s+@default\("SAR"\)/);
    expect(invoiceModel).toContain("@@index([status, createdAt])");
    expect(outboxModel).toContain("@@index([status, lockedUntil])");
    expect(payoutModel).toContain("@@index([status, requestedAt])");
    expect(bookingModel).toMatch(/affiliateCode\s+String\?/);

    const cascadeRegex =
      /creator\s+User\s+@relation\(fields:\s*\[creatorId\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade\)/;
    const restrictCreatorRegex =
      /creator\s+User\s+@relation\(fields:\s*\[creatorId\],\s*references:\s*\[id\],\s*onDelete:\s*Restrict\)/;
    expect(orderModel).toMatch(restrictCreatorRegex);
    expect(bookingModel).toMatch(restrictCreatorRegex);
    expect(subModel).toMatch(cascadeRegex);
    expect(broadcastModel).toMatch(cascadeRegex);

    expect(userModel).toMatch(/digitalOrders\s+DigitalOrder\[\]/);
    expect(userModel).toMatch(/creatorSubscribers\s+CreatorSubscriber\[\]/);
    expect(userModel).toMatch(/newsletterBroadcasts\s+NewsletterBroadcast\[\]/);
  });
});
