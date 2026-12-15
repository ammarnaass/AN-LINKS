import fs from "fs";
import path, { dirname } from "path";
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

const CLIENT_SERVER_PATTERNS = [
  {
    group: [
      "@/features/*/server",
      "@/features/*/server/*",
      "@/shared/server",
      "@/shared/server/*",
      "@/shared/lib/*.server",
      "@/shared/db",
      "@/shared/db/*",
      "../server",
      "../server/*",
      "../../server",
      "../../server/*",
      "../../../server",
      "../../../server/*",
    ],
    message:
      "Client UI, hooks, context, utils, validators, and client services must never import server or database modules.",
  },
];

const NON_UI_COMPONENT_PATTERNS = [
  {
    group: [
      "../components",
      "../components/*",
      "../../components",
      "../../components/*",
      "../../../components",
      "../../../components/*",
    ],
    message:
      "Non-UI layers (hooks, services, utils, validators, types, server) must never import from components; move shared types or mappers to types/ or utils/.",
  },
];

const NON_HOOK_LAYER_PATTERNS = [
  {
    group: [
      "../hooks",
      "../hooks/*",
      "../../hooks",
      "../../hooks/*",
      "../../../hooks",
      "../../../hooks/*",
    ],
    message:
      "Services, utils, validators, types, and server modules must never import from hooks; move shared DTOs to types/.",
  },
];

const NON_UTILITY_SERVICE_PATTERNS = [
  {
    group: [
      "../services",
      "../services/*",
      "../../services",
      "../../services/*",
      "../../../services",
      "../../../services/*",
    ],
    message:
      "Utils and validators must stay pure and never import client services; move async/network orchestration into ../hooks/.",
  },
];

const COMPONENT_SERVICE_PATTERNS = [
  {
    group: [
      "../services",
      "../services/*",
      "../../services",
      "../../services/*",
      "../../../services",
      "../../../services/*",
      "../../../../services",
      "../../../../services/*",
    ],
    message:
      "Feature components and contexts must not import client services directly; extract state/network logic into a feature hook in ../hooks/.",
  },
];

const FEATURE_NAMES = fs
  .readdirSync(path.join(__dirname, "src", "features"))
  .filter((name) => fs.statSync(path.join(__dirname, "src", "features", name)).isDirectory());

const selfBarrelRule = (feat) => ({
  group: [`@/features/${feat}`],
  message: `Do not import @/features/${feat} from inside features/${feat}; use relative imports instead.`,
});

const FEATURE_SELF_ALIAS_BLOCKS = FEATURE_NAMES.flatMap((feat) => [
  {
    files: [`src/features/${feat}/**/*.ts`, `src/features/${feat}/**/*.tsx`],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...BASE_RESTRICTED_PATTERNS, selfBarrelRule(feat)] },
      ],
    },
  },
  {
    files: [
      `src/features/${feat}/components/**/*.ts`,
      `src/features/${feat}/components/**/*.tsx`,
      `src/features/${feat}/context/**/*.ts`,
      `src/features/${feat}/context/**/*.tsx`,
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            ...CLIENT_SERVER_PATTERNS,
            ...COMPONENT_SERVICE_PATTERNS,
            selfBarrelRule(feat),
          ],
        },
      ],
    },
  },
  {
    files: [
      `src/features/${feat}/hooks/**/*.ts`,
      `src/features/${feat}/hooks/**/*.tsx`,
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            ...CLIENT_SERVER_PATTERNS,
            ...NON_UI_COMPONENT_PATTERNS,
            selfBarrelRule(feat),
          ],
        },
      ],
    },
  },
  {
    files: [
      `src/features/${feat}/services/**/*.ts`,
      `src/features/${feat}/services/**/*.tsx`,
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            ...CLIENT_SERVER_PATTERNS,
            ...NON_UI_COMPONENT_PATTERNS,
            ...NON_HOOK_LAYER_PATTERNS,
            selfBarrelRule(feat),
          ],
        },
      ],
    },
  },
  {
    files: [
      `src/features/${feat}/utils/**/*.ts`,
      `src/features/${feat}/utils/**/*.tsx`,
      `src/features/${feat}/validators/**/*.ts`,
      `src/features/${feat}/validators/**/*.tsx`,
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            ...CLIENT_SERVER_PATTERNS,
            ...NON_UI_COMPONENT_PATTERNS,
            ...NON_HOOK_LAYER_PATTERNS,
            ...NON_UTILITY_SERVICE_PATTERNS,
            selfBarrelRule(feat),
          ],
        },
      ],
    },
  },
  {
    files: [
      `src/features/${feat}/server/**/*.ts`,
      `src/features/${feat}/server/**/*.tsx`,
      `src/features/${feat}/types/**/*.ts`,
      `src/features/${feat}/types/**/*.tsx`,
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            ...NON_UI_COMPONENT_PATTERNS,
            ...NON_HOOK_LAYER_PATTERNS,
            selfBarrelRule(feat),
          ],
        },
      ],
    },
  },
]);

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
      "no-restricted-imports": ["error", { patterns: BASE_RESTRICTED_PATTERNS }],
    },
  },
  {
    files: ["src/app/**/*.ts", "src/app/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BASE_RESTRICTED_PATTERNS,
            {
              group: ["@/shared/db", "@/shared/db/*"],
              message:
                "App Router routes and pages must access data via feature server barrels, never @/shared/db directly.",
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
    files: [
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
            ...CLIENT_SERVER_PATTERNS,
            {
              group: ["@/features/*", "@/features/*/*"],
              message: "src/shared/** must remain dependency-free from src/features/**.",
            },
          ],
        },
      ],
    },
  },
  ...FEATURE_SELF_ALIAS_BLOCKS,
  {
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
];

export default eslintConfig;
