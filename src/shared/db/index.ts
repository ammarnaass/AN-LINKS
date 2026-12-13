import { prisma } from "./prisma";
export { prisma, prisma as db };

/** Execute a lightweight SELECT 1 probe for health/readiness endpoints. */
export async function checkDatabaseConnectivity(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}

