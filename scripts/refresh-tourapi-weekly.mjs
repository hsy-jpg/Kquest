import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

// Keep the standard development quota (1,000/day) in mind: 119 list calls,
// festival discovery, and at most 600 detail calls; retries capped at 900.
const output = resolve("artifacts/tourapi-weekly");
for (const args of [
  ["scripts/run-tourapi-pipeline.mjs", "--max-items", "200", "--include-events", "--strict-details", "--output-dir", output],
  ["scripts/import-kquest-json-to-supabase.mjs", "--allow-batch", "--weekly", "--input-dir", output, ...(process.argv.includes("--dry-run") ? ["--dry-run"] : [])],
]) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env: process.env });
  if (result.error || result.status !== 0) {
    console.error("Weekly refresh stopped; later steps were not executed.");
    process.exit(result.status || 1);
  }
}
