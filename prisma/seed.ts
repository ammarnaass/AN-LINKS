import { PrismaClient } from "@prisma/client";
import { hashSeedPassword } from "./seed-password.helper.ts";
import { seedFinancials } from "./seed-financials.ts";
import { seedPlatforms } from "./seed-platforms.ts";
import { seedFathiAccount } from "./seed-fathi.ts";
import { seedFamousCreators } from "./seed-creators.ts";
import { seedNotifications } from "./seed-notifications.ts";
import { assertSeedAllowed, resolveSeedPassword, shouldOverwriteSeedPasswords } from "./seed-guard.helper.ts";

const prisma = new PrismaClient();

async function main() {
  assertSeedAllowed();
  const overwritePasswords = shouldOverwriteSeedPasswords();
  console.log("🌱 Starting AN LINKS database seeding...");

  const adminHash = await hashSeedPassword(resolveSeedPassword("ADMIN", process.env));
  const clientHash = await hashSeedPassword(
    resolveSeedPassword("CLIENT", process.env, { fallbackToRandom: true })
  );

  // 1. Seed System Admin
  const admin = await prisma.user.upsert({
    where: { email: "admin@anlinks.dev" },
    update: {
      ...(overwritePasswords ? { passwordHash: adminHash } : {}),
      username: "sysadmin",
      role: "ADMIN",
      isSuspended: false,
    },
    create: {
      email: "admin@anlinks.dev",
      passwordHash: adminHash,
      username: "sysadmin",
      role: "ADMIN",
      isSuspended: false,
      profile: {
        create: {
          displayName: "مدير النظام | AN LINKS",
          bio: "الحساب الإداري الرسمي لإدارة وتشغيل منصة الروابط وتلقي البلاغات 🛡️",
          location: "الجزائر العاصمة، الجزائر",
          themeKey: "classic",
          accentColor: "#2563EB",
          buttonStyle: "filled",
          borderRadius: "rounded-xl",
          font: "Cairo",
          isPublished: true,
        },
      },
    },
  });

  // Ensure Admin profile has location set
  await prisma.profile.upsert({
    where: { userId: admin.id },
    create: {
      userId: admin.id,
      displayName: "مدير النظام | AN LINKS",
      bio: "الحساب الإداري الرسمي لإدارة وتشغيل منصة الروابط وتلقي البلاغات 🛡️",
      location: "الجزائر العاصمة، الجزائر",
      themeKey: "classic",
    },
    update: {
      location: "الجزائر العاصمة، الجزائر",
    },
  });

  const appBaseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");

  // Seed Admin Starter Links
  await prisma.link.deleteMany({ where: { userId: admin.id } });
  await prisma.link.createMany({
    data: [
      {
        userId: admin.id,
        title: "بوابة الإدارة المركزية | AN LINKS",
        url: `${appBaseUrl}/admin`,
        position: 0,
        isActive: true,
      },
      {
        userId: admin.id,
        title: "مركز الدعم الفني وتلقي البلاغات",
        url: "https://support.anlinks.dev",
        position: 1,
        isActive: true,
      },
      {
        userId: admin.id,
        title: "التوثيق الرسمي وسياسة الخدمة",
        url: "https://anlinks.dev/terms",
        position: 2,
        isActive: true,
      },
    ],
  });
  console.log(`✅ System Admin seeded: ${admin.email} (@${admin.username})`);

  // 2. Seed Client User
  const client = await prisma.user.upsert({
    where: { email: "client@anlinks.dev" },
    update: {
      ...(overwritePasswords ? { passwordHash: clientHash } : {}),
      username: "faisal_client",
      role: "USER",
      isSuspended: false,
      isSeeded: true,
    },
    create: {
      email: "client@anlinks.dev",
      passwordHash: clientHash,
      username: "faisal_client",
      role: "USER",
      isSuspended: false,
      isSeeded: true,
      profile: {
        create: {
          displayName: "فيصل الشمري",
          bio: "صانع محتوى تقني وتجارة رقمية 🚀 | روابطي ومتاجري الرسمية",
          avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
          themeKey: "layanDark",
          accentColor: "#4edea3",
          buttonStyle: "filled",
          borderRadius: "rounded-xl",
          font: "Cairo",
          isPublished: true,
        },
      },
    },
  });
  console.log(`✅ Client Account seeded: ${client.email} (@${client.username})`);

  // 3. Clear & Seed Client Links
  await prisma.link.deleteMany({ where: { userId: client.id } });
  const linksData = [
    {
      title: "متجري الرقمي - قوالب وتطبيقات",
      url: "https://store.anlinks.dev",
      position: 0,
      isActive: true,
    },
    {
      title: "قناتي على يوتيوب",
      url: "https://youtube.com/@faisal_demo",
      position: 1,
      isActive: true,
    },
    {
      title: "حجز استشارة خاصة عبر واتساب",
      url: "https://wa.me/966501234567",
      position: 2,
      isActive: true,
    },
    {
      title: "رابط تجريبي مؤرشف",
      url: "https://broken-link-example.com",
      position: 3,
      isActive: false,
    },
  ];

  const createdLinks = [];
  for (const item of linksData) {
    const l = await prisma.link.create({
      data: { ...item, userId: client.id },
    });
    createdLinks.push(l);
  }

  // 4. Clear & Seed Social Links
  await prisma.socialLink.deleteMany({ where: { userId: client.id } });
  const socialsData = [
    { network: "x", url: "https://x.com/faisal_client", position: 0 },
    { network: "youtube", url: "https://youtube.com/@faisal_client", position: 1 },
    { network: "github", url: "https://github.com/faisal_client", position: 2 },
    { network: "instagram", url: "https://instagram.com/faisal_client", position: 3 },
  ];
  for (const s of socialsData) {
    await prisma.socialLink.create({
      data: { ...s, userId: client.id },
    });
  }

  // 5. Seed 14 Days of Analytics Data
  await prisma.dailyProfileStat.deleteMany({ where: { username: client.username } });
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);

    const views = 900 + Math.floor(Math.sin(i) * 200) + (14 - i) * 20;
    await prisma.dailyProfileStat.create({
      data: {
        username: client.username,
        date: d,
        views,
        isSeeded: true,
      },
    });

    if (createdLinks[0]) {
      await prisma.dailyLinkStat.upsert({
        where: { linkId_date: { linkId: createdLinks[0].id, date: d } },
        update: { clicks: Math.floor(views * 0.12), isSeeded: true },
        create: { linkId: createdLinks[0].id, date: d, clicks: Math.floor(views * 0.12), isSeeded: true },
      });
    }
  }

  // 6. Seed Sample Pending Abuse Report for Testing
  await prisma.report.deleteMany({ where: { username: client.username } });
  await prisma.report.create({
    data: {
      username: client.username,
      reason: "other",
      details: "بلاغ تجريبي لاختبار دورة مراجعة المشغّل",
      reporterIp: "192.168.1.xxx",
      status: "PENDING",
    },
  });

  // 7. Seed Financial Infrastructure (Gateways, Plans, Currencies)
  await seedFinancials(prisma);

  // 8. Seed Verified Platforms Catalog
  await seedPlatforms(prisma);

  // 9. Seed Fathi Elkashti Creator Account
  await seedFathiAccount(prisma);

  // 10. Seed VIP Famous Creators Showcases
  await seedFamousCreators(prisma);

  // 11. Seed System Notifications
  await seedNotifications(prisma);

  console.log("🎉 Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

