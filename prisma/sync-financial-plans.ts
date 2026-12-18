import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { syncSubscriptionPlans } from "./seed-financials.ts";

try {
  if (fs.existsSync(".env")) process.loadEnvFile?.(".env");
} catch {
  // Ignore missing or unreadable .env; production injects env vars directly.
}

const prisma = new PrismaClient();

async function main() {
  await syncSubscriptionPlans(prisma);
  console.log("✅ Subscription plans, quotas, and prices synced.");
}

main()
  .catch((error) => {
    console.error("❌ Financial plans sync error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
