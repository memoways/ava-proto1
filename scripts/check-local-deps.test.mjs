import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { findDrift, formatReport } from "./check-local-deps.mjs";

const script = fileURLToPath(new URL("./check-local-deps.mjs", import.meta.url));

function project(t, locked, installed) {
  const root = mkdtempSync(join(tmpdir(), "check-local-deps-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "package-lock.json"), JSON.stringify({ packages: { "": { name: "demo" }, ...locked } }));
  for (const [path, version] of Object.entries(installed)) {
    mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, path, "package.json"), JSON.stringify({ version }));
  }
  return root;
}

const run = (root) => spawnSync(process.execPath, [script, root], { encoding: "utf8" });

test("is silent when every installed version matches", (t) => {
  const root = project(t, { "node_modules/a": { version: "1.0.0" } }, { "node_modules/a": "1.0.0" });
  const result = run(root);
  assert.equal(result.status, 0);
  assert.equal(result.stdout + result.stderr, "");
});

test("reports late, nested and missing packages with the command to run, and installs nothing", (t) => {
  const root = project(
    t,
    {
      "node_modules/@scope/a": { version: "2.0.0" },
      "node_modules/b/node_modules/c": { version: "1.1.0" },
      "node_modules/gone": { version: "3.0.0" },
    },
    { "node_modules/@scope/a": "1.0.0", "node_modules/b/node_modules/c": "1.0.0" },
  );
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /@scope\/a: 1\.0\.0 \(expected 2\.0\.0\)/);
  assert.match(result.stderr, /b\/node_modules\/c: 1\.0\.0 \(expected 1\.1\.0\)/);
  assert.match(result.stderr, /gone: missing \(expected 3\.0\.0\)/);
  assert.match(result.stderr, /Run: npm ci/);
  assert.equal(findDrift(root).length, 3);
});

test("ignores absent optional packages and linked workspaces, but not a late optional one", (t) => {
  const root = project(
    t,
    {
      "node_modules/@esbuild/linux-x64": { version: "1.0.0", optional: true },
      "node_modules/dev-only-optional": { version: "1.0.0", devOptional: true },
      "node_modules/linked": { link: true },
      "node_modules/present-optional": { version: "2.0.0", optional: true },
    },
    { "node_modules/present-optional": "1.0.0" },
  );
  assert.deepEqual(findDrift(root).map((entry) => entry.path), ["node_modules/present-optional"]);
});

test("keeps a long report short", () => {
  const drift = Array.from({ length: 20 }, (_, i) => ({ path: `node_modules/p${i}`, installed: null, expected: "1.0.0" }));
  assert.match(formatReport("/repo", drift), /and 5 more/);
});
