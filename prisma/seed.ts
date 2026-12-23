import { PrismaClient } from "@prisma/client";
import { hashSeedPassword } from "./seed-password.helper.ts";
import { seedFinancials } from "./seed-financials.ts";
import { seedPlatforms } from "./seed-platforms.ts";
import { assertSeedAllowed, resolveSeedPassword, shouldOverwriteSeedPasswords } from "./seed-guard.helper.ts";

const prisma = new PrismaClient();

/**
 * Operational production-safe database bootstrap.
 * Seeds ONLY:
 *  - The initial system admin account (`sysadmin`)
 *  - Operational catalog rows (currencies, plans/quotas/prices, disabled payment gateway rows, platforms)
 *
 * Zero demo users, zero fake statistics, zero sample abuse reports, zero dummy secrets.
 * For local UI showcase data, run `prisma/seed-demo.ts` explicitly against a local DB.
 */
async function main() {
  assertSeedAllowed();
  const overwritePasswords = shouldOverwriteSeedPasswords();
  console.log("🌱 Starting AN LINKS operational bootstrap seeding...");

  const adminHash = await hashSeedPassword(resolveSeedPassword("ADMIN", process.env));

  const admin = await prisma.user.upsert({
    where: { email: "admin@anlinks.dev" },
    update: {
      ...(overwritePasswords ? { passwordHash: adminHash } : {}),
      username: "sysadmin",
      role: "ADMIN",
      isSuspended: false,
      isSeeded: false,
    },
    create: {
      email: "admin@anlinks.dev",
      passwordHash: adminHash,
      username: "sysadmin",
      role: "ADMIN",
      isSuspended: false,
      isSeeded: false,
      profile: {
        create: {
          displayName: "مدير النظام | AN LINKS",
          bio: "الحساب الإداري الرسمي لإدارة وتشغيل منصة الروابط وتلقي البلاغات.",
          themeKey: "classic",
          accentColor: "#2563EB",
          buttonStyle: "filled",
          borderRadius: "rounded-xl",
          font: "Cairo",
          isPublished: false,
        },
      },
    },
  });

  await prisma.profile.upsert({
    where: { userId: admin.id },
    create: {
      userId: admin.id,
      displayName: "مدير النظام | AN LINKS",
      bio: "الحساب الإداري الرسمي لإدارة وتشغيل منصة الروابط وتلقي البلاغات.",
      themeKey: "classic",
      isPublished: false,
    },
    update: {},
  });

  console.log(`✅ System Admin ensured: ${admin.email} (@${admin.username})`);

  // Seed Financial Catalog (disabled unconfigured gateways, currencies, plans, quotas)
  await seedFinancials(prisma);

  // Seed Verified Platforms Catalog
  await seedPlatforms(prisma);

  console.log("🎉 Operational seeding completed cleanly!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
