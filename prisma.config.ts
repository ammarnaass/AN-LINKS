import fs from "node:fs";
import { defineConfig } from "prisma/config";

try {
  if (fs.existsSync(".env")) {
    process.loadEnvFile?.(".env");
  }
} catch {
  // Ignore missing or unreadable .env in CI where environment variables are injected directly.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "node --experimental-strip-types prisma/seed.ts",
  },
});
