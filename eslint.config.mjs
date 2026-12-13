import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const BASE_RESTRICTED_PATTERNS = [
  {
    group: ["@/features/*/*", "!@/features/*/server", "!@/features/*/edge"],
    message:
      "Import features only via their public barrel (@/features/<feature>, /server, or /edge). Use relative imports inside the same feature.",
  },
  {
    group: ["@/components/*", "@/lib/*"],
    message: "Legacy @/components and @/lib paths are deprecated; use @/shared/* or @/features/*.",
  },
];

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      ".worktrees/**",
      "node_modules/**",
      ".superpowers/**",
      "graphify-out/**",
      "next-env.d.ts",
      "playwright-report/**",
      "dist/**",
      "build/**",
      "coverage/**",
      ".agents/**",
      "agents/**",
      "skills/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: BASE_RESTRICTED_PATTERNS,
        },
      ],
    },
  },
  {
    files: [
      "src/features/*/components/**/*.ts",
      "src/features/*/components/**/*.tsx",
      "src/features/*/hooks/**/*.ts",
      "src/features/*/hooks/**/*.tsx",
      "src/features/*/context/**/*.ts",
      "src/features/*/context/**/*.tsx",
      "src/features/*/services/*.client.ts",
      "src/shared/ui/**/*.ts",
      "src/shared/ui/**/*.tsx",
      "src/shared/preview/**/*.ts",
      "src/shared/preview/**/*.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            {
              group: [
                "@/features/*/server",
                "@/shared/server",
                "@/shared/db",
                "@/shared/db/*",
                "../server",
                "../server/*",
              ],
              message:
                "Client UI, hooks, context, and client services must never import server or database modules.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/**/*.ts", "src/shared/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            {
              group: ["@/features/*", "@/features/*/*"],
              message: "src/shared/** must remain dependency-free from src/features/**.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
];

export default eslintConfig;
