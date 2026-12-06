import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const SCRIPT = new URL('./install-playwright.sh', import.meta.url).pathname;

/** Runs the script with stubbed system commands; the first `failures` Playwright calls fail. */
function install(phase, failures, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pw-install-'));
  const log = join(dir, 'calls.log');
  writeFileSync(log, '');
  const stub = (name, body) => {
    writeFileSync(join(dir, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(dir, name), 0o755);
  };
  stub('sudo', 'echo "sudo $1" >> "$LOG"; exec "$@"');
  stub('timeout', 'shift; echo "limit $1" >> "$LOG"; shift; exec "$@"');
  stub('pkill', 'echo "pkill $*" >> "$LOG"');
  stub('dpkg', 'echo "dpkg $*" >> "$LOG"');
  stub('node', `echo "playwright \${*:2}" >> "$LOG"
[ "$(grep -c '^playwright' "$LOG")" -gt ${failures} ]`);
  const result = spawnSync('bash', [SCRIPT, phase], {
    encoding: 'utf8',
    env: {
      PATH: `${dir}:/usr/bin:/bin`, LOG: log, PW_RETRY_DELAY: '0',
      PW_APT_CONF: join(dir, 'apt.conf'), PW_APT_MIRRORS: join(dir, 'absent'), ...env,
    },
  });
  const calls = readFileSync(log, 'utf8').trim().split('\n');
  let aptConf = '';
  try { aptConf = readFileSync(join(dir, 'apt.conf'), 'utf8'); } catch { /* browsers phase writes none */ }
  rmSync(dir, { recursive: true, force: true });
  return { status: result.status, output: result.stdout, calls, aptConf };
}

const count = (calls, prefix) => calls.filter(line => line.startsWith(prefix)).length;

test('system dependencies: a failed attempt releases apt/dpkg before the retry', () => {
  const { status, calls, aptConf } = install('deps', 1);
  assert.equal(status, 0);
  assert.equal(count(calls, 'playwright install-deps chromium firefox webkit'), 2);
  const release = calls.findIndex(line => line.startsWith('pkill -KILL'));
  const retry = calls.findLastIndex(line => line.startsWith('playwright'));
  assert.ok(release > 0 && release < retry);
  assert.ok(calls.indexOf('dpkg --configure -a') < retry);
  assert.match(aptConf, /DPkg::Lock::Timeout "120";/);
  // The timeout must run as root, otherwise it cannot kill the root apt-get.
  assert.ok(calls.includes('sudo timeout'));
});

test('three failed attempts fail the step and are flagged as infrastructure', () => {
  const { status, calls, output } = install('deps', 3);
  assert.equal(status, 1);
  assert.equal(count(calls, 'playwright'), 3);
  assert.equal(output.match(/::warning title=INFRA/g).length, 3);
});

test('browser download is retried without touching apt', () => {
  const { status, calls } = install('browsers', 2);
  assert.equal(status, 0);
  assert.equal(count(calls, 'playwright install chromium firefox webkit'), 3);
  assert.equal(count(calls, 'sudo'), 0);
  assert.equal(count(calls, 'pkill'), 0);
});

test('fault injection shortens the first attempt only', () => {
  const { calls } = install('browsers', 1, { PW_FIRST_ATTEMPT_TIMEOUT: '7' });
  assert.deepEqual(calls.filter(line => line.startsWith('limit')), ['limit 7', 'limit 180']);
});

test('an unknown phase is refused', () => {
  assert.equal(spawnSync('bash', [SCRIPT, 'all'], { encoding: 'utf8' }).status, 2);
});

test('the workflows share one browser cache key and install only the engines the config uses', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const keyLine = path => read(path).match(/echo "key=(playwright-[^"]+)"/)?.[1];
  const key = keyLine('../workflows/core-experience-quality.yml');
  assert.ok(key);
  assert.equal(keyLine('../workflows/playwright-browser-cache.yml'), key);
  const engines = read('./install-playwright.sh').match(/BROWSERS=\(([^)]+)\)/)[1].split(' ');
  assert.ok(key.endsWith(engines.join('-')));
  const devices = new Set([...read('../../playwright.config.ts').matchAll(/devices\["([^"]+)"\]/g)].map(m => m[1]));
  // A new device in the config must be mapped here, and its engine installed.
  const engineOf = { 'Desktop Chrome': 'chromium', 'Desktop Firefox': 'firefox', 'Desktop Safari': 'webkit', 'iPhone 13': 'webkit', 'iPad Pro 11': 'webkit' };
  assert.deepEqual([...new Set([...devices].map(name => engineOf[name]))].sort(), [...engines].sort());
});
