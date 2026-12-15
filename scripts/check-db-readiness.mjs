import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const REQUIRED_RUNTIME_ENV = ["DATABASE_URL", "NEXTAUTH_SECRET", "PAYMENT_ENCRYPTION_KEY"];
const RECOMMENDED_PROD_ENV = [
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "CRON_SECRET",
  "NEXT_PUBLIC_APP_URL",
];

async function main() {
  const missingRequired = REQUIRED_RUNTIME_ENV.filter((k) => !process.env[k]?.trim());
  const missingProd = RECOMMENDED_PROD_ENV.filter((k) => !process.env[k]?.trim());

  const migrationsDir = path.join(process.cwd(), "prisma", "migrations");
  const localMigrations = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    console.error(JSON.stringify({ ok: false, missingRequired, missingProd, error: "DATABASE_URL is missing" }, null, 2));
    process.exit(1);
  }

  const parsed = new URL(rawUrl);
  if (!parsed.searchParams.has("connect_timeout")) parsed.searchParams.set("connect_timeout", "15");
  const prisma = new PrismaClient({ datasources: { db: { url: parsed.toString() } } });

  try {
    const start = Date.now();
    await prisma.$queryRawUnsafe("SELECT 1");
    const latencyMs = Date.now() - start;

    const [{ has_mig: hasMigrationsTable }] = await prisma.$queryRawUnsafe(
      `SELECT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = '_prisma_migrations') AS has_mig`
    );

    const appliedRows = hasMigrationsTable
      ? await prisma.$queryRawUnsafe(
          `SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`
        )
      : [];
    const appliedSet = new Set(appliedRows.map((r) => r.migration_name));
    const unappliedMigrations = localMigrations.filter((m) => !appliedSet.has(m));

    const [{ users_exists: usersTableExists }] = await prisma.$queryRawUnsafe(
      `SELECT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'User') AS users_exists`
    );
    const [{ has_is_deleted: hasIsDeletedColumn }] = await prisma.$queryRawUnsafe(
      `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'isDeleted') AS has_is_deleted`
    );
    const userCount = usersTableExists
      ? Number((await prisma.$queryRawUnsafe(`SELECT count(*)::int AS cnt FROM "User"`))[0]?.cnt ?? 0)
      : 0;

    const ready =
      missingRequired.length === 0 &&
      unappliedMigrations.length === 0 &&
      hasIsDeletedColumn &&
      userCount > 0;

    console.log(
      JSON.stringify(
        {
          ready,
          latencyMs,
          hasMigrationsTable,
          unappliedMigrations,
          usersTableExists,
          hasIsDeletedColumn,
          userCount,
          missingRequired,
          missingProd,
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("DB readiness check failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
