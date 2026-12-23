import { PrismaClient } from "@prisma/client";
import { hashSeedPassword } from "./seed-password.helper.ts";
import { seedFathiAccount } from "./seed-fathi.ts";
import { seedFamousCreators } from "./seed-creators.ts";
import { seedNotifications } from "./seed-notifications.ts";
import { seedDemoCoupon } from "./seed-financials.ts";
import { isLocalDatabaseUrl, resolveSeedPassword, shouldOverwriteSeedPasswords } from "./seed-guard.helper.ts";

const prisma = new PrismaClient();

/**
 * Local development showcase seed ONLY.
 * Strictly refuses to run in production or against any non-local database URL.
 */
async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run seed-demo.ts in production.");
  }
  const localDb = isLocalDatabaseUrl(process.env.DATABASE_URL);
  if (localDb !== true) {
    throw new Error("Refusing to run seed-demo.ts against a non-local or missing DATABASE_URL.");
  }

  console.log("🎭 Seeding LOCAL demo showcase data (never for production)...");
  const overwritePasswords = shouldOverwriteSeedPasswords();
  const clientHash = await hashSeedPassword(
    resolveSeedPassword("CLIENT", process.env, { fallbackToRandom: true })
  );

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
          displayName: "Demo Creator",
          bio: "Local development showcase profile.",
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

  await seedDemoCoupon(prisma);
  await seedFathiAccount(prisma);
  await seedFamousCreators(prisma);
  await seedNotifications(prisma);

  console.log(`✅ Local demo showcase seeded (demo client: @${client.username}).`);
}

main()
  .catch((e) => {
    console.error("❌ Demo seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
