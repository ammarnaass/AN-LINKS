import { PrismaClient } from "@prisma/client";
import { FAMOUS_CREATORS } from "./data/creators-data.ts";

const prisma = new PrismaClient();

const KNOWN_DEMO_EMAILS = [
  "client@anlinks.dev",
  "fathi@anlinks.dev",
  ...FAMOUS_CREATORS.map((c) => c.email.toLowerCase()),
];

const KNOWN_DEMO_USERNAMES = [
  "faisal_client",
  "fathi",
  ...FAMOUS_CREATORS.map((c) => c.username),
];

export async function runAnalyticsHygieneCleanup(options?: { purgeDemoStats?: boolean }) {
  const purgeDemoStats = Boolean(options?.purgeDemoStats);

  // 1. Flag known showcase/demo user accounts as isSeeded = true
  const seededUsersRes = await prisma.user.updateMany({
    where: {
      OR: [
        { email: { in: KNOWN_DEMO_EMAILS } },
        { username: { in: KNOWN_DEMO_USERNAMES } },
      ],
    },
    data: { isSeeded: true },
  });

  // 2. Find all seeded user IDs and usernames
  const seededUsers = await prisma.user.findMany({
    where: { isSeeded: true },
    select: { id: true, username: true },
  });
  const seededUserIds = seededUsers.map((u) => u.id);
  const seededUsernames = seededUsers.map((u) => u.username);

  let flaggedProfileStats = 0;
  let flaggedLinkStats = 0;

  if (purgeDemoStats) {
    if (seededUsernames.length > 0) {
      const delProf = await prisma.dailyProfileStat.deleteMany({
        where: { OR: [{ isSeeded: true }, { username: { in: seededUsernames } }] },
      });
      flaggedProfileStats = delProf.count;
    }
    if (seededUserIds.length > 0) {
      const delLinks = await prisma.dailyLinkStat.deleteMany({
        where: { OR: [{ isSeeded: true }, { link: { userId: { in: seededUserIds } } }] },
      });
      flaggedLinkStats = delLinks.count;
    }
  } else {
    if (seededUsernames.length > 0) {
      const updProf = await prisma.dailyProfileStat.updateMany({
        where: { username: { in: seededUsernames }, isSeeded: false },
        data: { isSeeded: true },
      });
      flaggedProfileStats = updProf.count;
    }
    if (seededUserIds.length > 0) {
      const updLinks = await prisma.dailyLinkStat.updateMany({
        where: { link: { userId: { in: seededUserIds } }, isSeeded: false },
        data: { isSeeded: true },
      });
      flaggedLinkStats = updLinks.count;
    }
  }

  // 3. Flag invoices & subscriptions paid via gateways currently in test mode (or known test prefixes) as sandbox
  const testGateways = await prisma.paymentGateway.findMany({
    where: { isTestMode: true },
    select: { code: true },
  });
  const testGatewayCodes = testGateways.map((g) => g.code);

  let flaggedInvoices = 0;
  let flaggedSubs = 0;
  if (testGatewayCodes.length > 0) {
    const invRes = await prisma.financialInvoice.updateMany({
      where: {
        isSandbox: false,
        OR: [
          { gatewayCode: { in: testGatewayCodes } },
          { userId: { in: seededUserIds } },
        ],
      },
      data: { isSandbox: true },
    });
    flaggedInvoices = invRes.count;

    const subRes = await prisma.userSubscription.updateMany({
      where: {
        isSandbox: false,
        OR: [
          { gatewayCode: { in: testGatewayCodes } },
          { userId: { in: seededUserIds } },
        ],
      },
      data: { isSandbox: true },
    });
    flaggedSubs = subRes.count;
  }

  return {
    seededUsersUpdated: seededUsersRes.count,
    totalSeededUsers: seededUsers.length,
    profileStatsUpdatedOrPurged: flaggedProfileStats,
    linkStatsUpdatedOrPurged: flaggedLinkStats,
    sandboxInvoicesFlagged: flaggedInvoices,
    sandboxSubscriptionsFlagged: flaggedSubs,
    purgeDemoStats,
  };
}

const entryArg = process.argv[1] || "";
if (entryArg.includes("cleanup-seed-sandbox.ts") || !process.env.VITEST) {
  const purge = process.argv.includes("--purge-demo-stats");
  runAnalyticsHygieneCleanup({ purgeDemoStats: purge })
    .then((summary) => {
      console.log("✅ Admin Analytics & Sandbox Hygiene Cleanup Complete:", JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error("❌ Cleanup error:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
