// Reports installed packages that do not match package-lock.json.
// Read-only and offline: it never installs anything.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

export function findDrift(root) {
  const { packages } = readJson(join(root, "package-lock.json"));
  const drift = [];
  for (const [path, locked] of Object.entries(packages)) {
    if (!path || locked.link) continue;
    const manifest = join(root, path, "package.json");
    if (!existsSync(manifest)) {
      // Optional packages built for another OS or CPU are legitimately absent.
      if (!locked.optional && !locked.devOptional) drift.push({ path, installed: null, expected: locked.version });
      continue;
    }
    const installed = readJson(manifest).version;
    if (installed !== locked.version) drift.push({ path, installed, expected: locked.version });
  }
  return drift;
}

export function formatReport(root, drift, limit = 15) {
  const lines = drift
    .slice(0, limit)
    .map(({ path, installed, expected }) =>
      `  ${path.replace(/^node_modules\//, "")}: ${installed ?? "missing"} (expected ${expected})`);
  if (drift.length > limit) lines.push(`  ... and ${drift.length - limit} more`);
  return [
    `Local dependencies differ from package-lock.json (${drift.length}):`,
    ...lines,
    `Run: npm ci   (in ${root})`,
  ].join("\n");
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? ".");
  const drift = findDrift(root);
  if (drift.length) {
    console.error(formatReport(root, drift));
    process.exitCode = 1;
  }
}
