import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compareContract, loadSnapshot } from "./lib/contract.mjs";

/**
 * Compare the snapshot in docs/uvp-template-contract.json with the live
 * contract printed by `uvp template contract --json`.
 *
 * Exit 78 (EX_CONFIG) when the installed uvp does not expose the command yet
 * (the command ships after the next uvp release); exit 1 on drift; 0 on match.
 */

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const snapshot = await loadSnapshot(root);

const result = spawnSync("uvp", ["template", "contract", "--json"], {
  encoding: "utf8",
  timeout: 30_000,
  maxBuffer: 4 * 1024 * 1024,
});
if (result.error !== undefined || result.status !== 0) {
  console.error("undetermined: `uvp template contract --json` is not available");
  if (result.error !== undefined) console.error(String(result.error.message));
  else console.error((result.stderr || result.stdout || "").trim());
  process.exit(78);
}

let live;
try {
  live = JSON.parse(result.stdout);
} catch (error) {
  console.error(`invalid JSON from uvp template contract: ${String(error)}`);
  process.exit(1);
}

const problems = compareContract(snapshot, live);
if (problems.length > 0) {
  console.error("contract drift between snapshot and uvp:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  `contract: matches snapshot (uvp ${String(live.uvp_version ?? "unknown")}, ${live.features.length} features, ${live.placeholders.length} placeholders)`,
);
