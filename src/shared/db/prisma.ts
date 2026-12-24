import { PrismaClient } from "@prisma/client";

const rawDbUrl =
  [
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.PRISMA_DATABASE_URL,
  ].find((v) => Boolean(v && /^postgres(ql)?:\/\//i.test(v.trim()))) ||
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL_POOLED ||
  process.env.POSTGRES_URL ||
  process.env.PRISMA_DATABASE_URL;

function buildResilientDbUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    const isLocal = ["localhost", "127.0.0.1", "::1", "0.0.0.0"].includes(parsed.hostname.toLowerCase());
    if (!isLocal) {
      if (!parsed.searchParams.has("connect_timeout")) parsed.searchParams.set("connect_timeout", "15");
      if (!parsed.searchParams.has("pool_timeout")) parsed.searchParams.set("pool_timeout", "25");
      if (!parsed.searchParams.has("connection_limit")) parsed.searchParams.set("connection_limit", "3");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

const resolvedDbUrl = buildResilientDbUrl(rawDbUrl);

if (resolvedDbUrl && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = resolvedDbUrl;
} else if (!resolvedDbUrl && typeof window === "undefined") {
  console.error(
    "[Prisma Engine] Warning: No database connection string found in process.env. " +
    "Checked: DATABASE_URL, DATABASE_URL_POOLED, POSTGRES_URL, PRISMA_DATABASE_URL. " +
    "On Vercel, ensure DATABASE_URL has checkboxes enabled for both 'Production' and 'Preview'."
  );
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: resolvedDbUrl
      ? {
          db: {
            url: resolvedDbUrl,
          },
        }
      : undefined,
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
