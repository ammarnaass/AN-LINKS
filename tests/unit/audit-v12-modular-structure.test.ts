import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { PLATFORMS_SEED_DATA } from "../../prisma/seed-platforms";
import { PAYMENT_GATEWAYS_SEED, CURRENCIES_SEED } from "../../prisma/data/financials-gateways-currencies";
import { SUBSCRIPTION_PLANS_SEED } from "../../prisma/data/financials-plans";

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

describe("Audit v12 Batch 1 — Modular Structure & Barrel Guards", () => {
  it("ensures every feature folder in src/features/* has a public index.ts entry point", () => {
    const featuresRoot = path.resolve(process.cwd(), "src/features");
    const features = fs
      .readdirSync(featuresRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    const missing = features.filter(
      (f) =>
        !fs.existsSync(path.join(featuresRoot, f, "index.ts")) &&
        !fs.existsSync(path.join(featuresRoot, f, "index.tsx"))
    );
    expect(missing).toEqual([]);
  });

  it("enforces <= 250 lines limit across all src/ and prisma/ TS/TSX files", () => {
    const files = [
      ...walkTsFiles(path.resolve(process.cwd(), "src")),
      ...walkTsFiles(path.resolve(process.cwd(), "prisma")),
    ];
    const oversized = files
      .map((file) => ({
        file: path.relative(process.cwd(), file),
        lines: fs.readFileSync(file, "utf8").split("\n").length - 1,
      }))
      .filter((x) => x.lines > 250);

    expect(oversized).toEqual([]);
  });

  it("keeps client components free of server-folder imports and routes shared helpers via src/shared", () => {
    const srcFiles = walkTsFiles(path.resolve(process.cwd(), "src"));
    const clientServerLeaks: string[] = [];
    for (const f of srcFiles) {
      const content = fs.readFileSync(f, "utf8");
      if (content.includes('"use client"') || content.includes("'use client'")) {
        if (/from\s+["'][^"']*\/server\/[^"']*["']/.test(content)) {
          clientServerLeaks.push(path.relative(process.cwd(), f));
        }
      }
    }
    expect(clientServerLeaks).toEqual([]);
  });

  it("preserves full seed catalogs after splitting seed-platforms and seed-financials", () => {
    expect(PLATFORMS_SEED_DATA).toHaveLength(20);
    expect(PAYMENT_GATEWAYS_SEED.length).toBeGreaterThanOrEqual(8);
    expect(CURRENCIES_SEED.length).toBeGreaterThanOrEqual(6);
    expect(SUBSCRIPTION_PLANS_SEED).toHaveLength(3);
  });

  it("enforces zero direct fetch() calls inside UI components, hooks, context, utils, and Next.js pages", () => {
    const featuresRoot = path.resolve(process.cwd(), "src/features");
    const sharedRoot = path.resolve(process.cwd(), "src/shared");
    const uiFiles = [
      ...walkTsFiles(path.resolve(process.cwd(), "src/app")).filter((f) => f.endsWith(".tsx")),
      ...walkTsFiles(path.join(sharedRoot, "ui")),
      ...walkTsFiles(path.join(sharedRoot, "i18n/context")),
      path.join(sharedRoot, "lib/pricing-calculator.ts"),
      ...fs
        .readdirSync(featuresRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .flatMap((d) =>
          (["components", "hooks", "context", "utils"] as const).flatMap((sub) => {
            const subDir = path.join(featuresRoot, d.name, sub);
            return fs.existsSync(subDir) ? walkTsFiles(subDir) : [];
          })
        ),
    ];

    const directFetchCallers: string[] = [];
    for (const f of uiFiles) {
      const content = fs.readFileSync(f, "utf8");
      if (/\bfetch\s*\(/.test(content)) {
        directFetchCallers.push(path.relative(process.cwd(), f));
      }
    }

    expect(directFetchCallers).toEqual([]);
  });

  it("prevents src/shared/ from importing @/features/* and keeps *.client.* files inside services/ or shared/lib/", () => {
    const sharedFiles = walkTsFiles(path.resolve(process.cwd(), "src/shared"));
    const sharedFeatureLeaks = sharedFiles
      .filter((f) => /@\/features\//.test(fs.readFileSync(f, "utf8")))
      .map((f) => path.relative(process.cwd(), f));
    expect(sharedFeatureLeaks).toEqual([]);

    const allSrcFiles = walkTsFiles(path.resolve(process.cwd(), "src"));
    const misplacedClients = allSrcFiles
      .map((f) => path.relative(process.cwd(), f))
      .filter(
        (rel) =>
          rel.includes(".client.") &&
          !rel.includes("/services/") &&
          !rel.startsWith("src/shared/lib/")
      );
    expect(misplacedClients).toEqual([]);
  });

  it("ensures all server-backed features expose server.ts and blocks deep subpath imports across app/features", () => {
    const featuresRoot = path.resolve(process.cwd(), "src/features");
    const missingServerBarrels = fs
      .readdirSync(featuresRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .filter(
        (name) =>
          fs.existsSync(path.join(featuresRoot, name, "server")) &&
          !fs.existsSync(path.join(featuresRoot, name, "server.ts"))
      );
    expect(missingServerBarrels).toEqual([]);

    const appFiles = walkTsFiles(path.resolve(process.cwd(), "src/app"));
    const featureFiles = walkTsFiles(featuresRoot);
    const mwFile = path.resolve(process.cwd(), "src/middleware.ts");
    const deepLeaks: string[] = [];
    const importRegex = /from\s+["']@\/features\/([^/"'\n]+)\/([^"'\n]+)["']/g;

    for (const file of [...appFiles, ...featureFiles, ...(fs.existsSync(mwFile) ? [mwFile] : [])]) {
      const rel = path.relative(process.cwd(), file);
      const matchCur = rel.match(/^src\/features\/([^/]+)\//);
      const curFeat = matchCur?.[1] ?? null;
      const content = fs.readFileSync(file, "utf8");
      for (const m of content.matchAll(importRegex)) {
        const targetFeat = m[1];
        const subpath = m[2];
        if (curFeat === targetFeat || subpath === "server" || subpath === "edge") continue;
        deepLeaks.push(`${rel} -> @/features/${targetFeat}/${subpath}`);
      }
    }

    expect(deepLeaks).toEqual([]);
  });

  it("maintains zero bidirectional or multi-hop cycles (DAG across features)", () => {
    const featuresRoot = path.resolve(process.cwd(), "src/features");
    const features = fs
      .readdirSync(featuresRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

    const edges = new Map<string, Set<string>>();
    const adj = new Map<string, Set<string>>();
    for (const f of features) adj.set(f, new Set());
    const featRefRe = /@\/features\/([a-zA-Z0-9_-]+)/g;

    for (const feat of features) {
      const files = walkTsFiles(path.join(featuresRoot, feat));
      for (const file of files) {
        const content = fs.readFileSync(file, "utf8");
        for (const m of content.matchAll(featRefRe)) {
          const target = m[1];
          if (target === feat) continue;
          adj.get(feat)!.add(target);
          const edgeKey = `${feat} -> ${target}`;
          if (!edges.has(edgeKey)) edges.set(edgeKey, new Set());
          edges.get(edgeKey)!.add(path.relative(featuresRoot, file));
        }
      }
    }

    const bidirectionalCycles: string[] = [];
    for (const [edge, sources] of [...edges.entries()].sort()) {
      const [a, b] = edge.split(" -> ");
      if (a < b && edges.has(`${b} -> ${a}`)) {
        bidirectionalCycles.push(
          `${a} <-> ${b} (${[...sources].slice(0, 2).join(", ")})`
        );
      }
    }

    let idx = 0;
    const indices = new Map<string, number>();
    const low = new Map<string, number>();
    const onStack = new Set<string>();
    const stack: string[] = [];
    const sccs: string[][] = [];
    function strongConnect(v: string) {
      indices.set(v, idx);
      low.set(v, idx);
      idx++;
      stack.push(v);
      onStack.add(v);
      for (const w of adj.get(v) || []) {
        if (!indices.has(w)) {
          strongConnect(w);
          low.set(v, Math.min(low.get(v)!, low.get(w)!));
        } else if (onStack.has(w)) {
          low.set(v, Math.min(low.get(v)!, indices.get(w)!));
        }
      }
      if (low.get(v) === indices.get(v)) {
        const comp: string[] = [];
        while (true) {
          const w = stack.pop()!;
          onStack.delete(w);
          comp.push(w);
          if (w === v) break;
        }
        if (comp.length > 1) sccs.push(comp);
      }
    }
    for (const f of features) if (!indices.has(f)) strongConnect(f);

    expect(bidirectionalCycles).toEqual([]);
    expect(sccs).toEqual([]);
  });
});
