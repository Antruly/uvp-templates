import { readFile } from "node:fs/promises";
import path from "node:path";

/** Compare the pinned registry contract with `uvp template contract --json`. */
export const compareContract = (snapshot, live) => {
  const problems = [];
  if (snapshot.schema !== live.schema) {
    problems.push(`schema: snapshot ${String(snapshot.schema)} vs uvp ${String(live.schema)}`);
  }
  const compareList = (key) => {
    const left = snapshot[key];
    const right = live[key];
    if (!Array.isArray(left) || !Array.isArray(right)) {
      problems.push(`${key}: expected arrays on both sides`);
      return;
    }
    const missing = left.filter((item) => !right.includes(item));
    const extra = right.filter((item) => !left.includes(item));
    if (missing.length > 0) problems.push(`${key}: missing from uvp contract: ${missing.join(", ")}`);
    if (extra.length > 0) problems.push(`${key}: present in uvp contract but not snapshot: ${extra.join(", ")}`);
    if (missing.length === 0 && extra.length === 0 && JSON.stringify(left) !== JSON.stringify(right)) {
      problems.push(`${key}: order differs between snapshot and uvp contract`);
    }
  };
  compareList("features");
  compareList("placeholders");
  compareList("route_methods");
  return problems;
};

export const loadSnapshot = async (root) =>
  JSON.parse(await readFile(path.join(root, "docs", "uvp-template-contract.json"), "utf8"));
