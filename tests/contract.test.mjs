import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { FEATURES, PACKAGE_SCHEMA, readPackage } from "../scripts/lib/package.mjs";
import { compareContract } from "../scripts/lib/contract.mjs";
import { temporaryRoot, writePackage } from "./helpers.mjs";

const contract = JSON.parse(
  await readFile(new URL("../docs/uvp-template-contract.json", import.meta.url), "utf8"),
);

test("the registry feature vocabulary matches the pinned uvp template contract", () => {
  assert.equal(contract.schema, PACKAGE_SCHEMA);
  assert.deepEqual(FEATURES, contract.features);
  assert.equal(new Set(FEATURES).size, FEATURES.length);
  assert.equal(FEATURES.length, 24);
  for (const feature of ["redis", "http-client", "ws-client", "socks5", "tcp", "udp", "http-proxy", "capi", "zlib", "brotli", "orm", "db-mysql", "db-pgsql", "db-odbc", "db-mongodb"]) {
    assert.ok(FEATURES.includes(feature), `${feature} is missing from the registry feature vocabulary`);
  }
});

test("the pinned contract records placeholders, limits, layouts, commands and route methods", () => {
  assert.deepEqual(contract.placeholders, ["project.name", "project.port", "features"]);
  assert.deepEqual(contract.route_methods, ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "WS"]);
  assert.deepEqual(contract.module_layouts, ["single", "split"]);
  assert.equal(contract.limits.maxFiles, 512);
  assert.equal(contract.limits.maxTotalBytes, 8388608);
  assert.deepEqual(contract.commands, [
    "search",
    "get",
    "fetch",
    "registry",
    "validate",
    "import",
    "export",
    "remove",
    "contract",
    "pack",
    "init",
  ]);
});

test("compareContract accepts a matching live contract and reports drift both ways", () => {
  const live = JSON.parse(JSON.stringify(contract));
  assert.deepEqual(compareContract(contract, live), []);
  const missingFeature = JSON.parse(JSON.stringify(contract));
  missingFeature.features = missingFeature.features.filter((feature) => feature !== "redis");
  assert.match(compareContract(contract, missingFeature).join("\n"), /features: missing from uvp contract: redis/u);
  const extraFeature = JSON.parse(JSON.stringify(contract));
  extraFeature.features.push("future-feature");
  assert.match(compareContract(contract, extraFeature).join("\n"), /present in uvp contract but not snapshot: future-feature/u);
  const changedPlaceholder = JSON.parse(JSON.stringify(contract));
  changedPlaceholder.placeholders = ["project.name"];
  assert.match(compareContract(contract, changedPlaceholder).join("\n"), /placeholders/u);
  const changedLimit = JSON.parse(JSON.stringify(contract));
  changedLimit.limits.maxFiles = 1024;
  assert.match(compareContract(contract, changedLimit).join("\n"), /limits\.maxFiles: snapshot 512 vs uvp 1024/u);
  const droppedCommand = JSON.parse(JSON.stringify(contract));
  droppedCommand.commands = droppedCommand.commands.filter((command) => command !== "pack");
  assert.match(compareContract(contract, droppedCommand).join("\n"), /commands: missing from uvp contract: pack/u);
});

test("a package declaring current uvp features passes registry preflight", async (t) => {
  const root = await temporaryRoot();
  t.after(() => import("node:fs/promises").then(({ rm }) => rm(root, { recursive: true, force: true })));
  const { directory } = await writePackage(root, {
    manifest: { requires: { features: ["redis", "capi", "orm", "db-pgsql"] } },
  });
  const result = await readPackage(directory);
  assert.equal(result.ok, true, result.problems.join("\n"));
  assert.deepEqual(result.manifest.requires.features, ["redis", "capi", "orm", "db-pgsql"]);
});
