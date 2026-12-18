#!/usr/bin/env node
import { evaluateLaunchReadiness } from "./lib/launch-readiness.mjs";

const result = evaluateLaunchReadiness(process.env);
console.log(JSON.stringify(result, null, 2));

if (!result.ok) {
  console.error("Launch readiness check failed:", result.errors.join("; "));
  process.exit(1);
}
