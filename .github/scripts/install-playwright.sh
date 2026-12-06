#!/usr/bin/env bash
# Playwright install for CI, in two separately retried phases: `deps` (apt) and
# `browsers` (downloads). Usage: install-playwright.sh deps|browsers
#
# Why not `playwright install --with-deps` under `timeout`: that timeout could not
# kill the root apt-get started through sudo, which kept the dpkg lock and made
# every retry fail (runs 46904113790, 46906004240). Here the timeout runs as root,
# so it signals the whole process group, and leftovers are removed before a retry.
set -u

BROWSERS=(chromium firefox webkit) # every engine used by playwright.config.ts
ATTEMPTS=3
CLI=node_modules/@playwright/test/cli.js
APT_CONF=${PW_APT_CONF:-/etc/apt/apt.conf.d/99ci-playwright}
MIRRORS=${PW_APT_MIRRORS:-/etc/apt/apt-mirrors.txt}
RETRY_DELAY=${PW_RETRY_DELAY:-20}

phase=${1:-}
case "$phase" in
  deps) limit=${PW_ATTEMPT_TIMEOUT:-300} ;;
  browsers) limit=${PW_ATTEMPT_TIMEOUT:-180} ;;
  *) echo "usage: $0 deps|browsers" >&2; exit 2 ;;
esac
node_bin=$(command -v node)

if [ "$phase" = deps ]; then
  # Same signed Ubuntu packages; avoid the stalled Azure mirror.
  if [ -f "$MIRRORS" ]; then
    sudo sed -i 's|http://azure.archive.ubuntu.com/ubuntu|http://archive.ubuntu.com/ubuntu|g' "$MIRRORS"
  fi
  # Wait for the dpkg lock instead of failing, bound stalled downloads, and keep
  # dpkg in apt's process group (a pty would start a new session).
  printf '%s\n' \
    'DPkg::Lock::Timeout "120";' \
    'Dpkg::Use-Pty "0";' \
    'Acquire::Retries "3";' \
    'Acquire::http::Timeout "30";' \
    'Acquire::https::Timeout "30";' | sudo tee "$APT_CONF" >/dev/null
fi

run_attempt() {
  if [ "$phase" = deps ]; then
    sudo timeout --kill-after=15 "$1" "$node_bin" "$CLI" install-deps "${BROWSERS[@]}"
  else
    timeout --kill-after=15 "$1" "$node_bin" "$CLI" install "${BROWSERS[@]}"
  fi
}

release_apt() {
  echo "Releasing apt/dpkg before the next attempt"
  sudo pkill -KILL -x 'apt|apt-get|dpkg' || true
  sudo timeout --kill-after=15 120 dpkg --configure -a || true
}

for attempt in $(seq 1 "$ATTEMPTS"); do
  current=$limit
  # Fault injection, to prove on a real runner that a killed attempt does not block the next one.
  if [ "$attempt" = 1 ] && [ -n "${PW_FIRST_ATTEMPT_TIMEOUT:-}" ]; then current=$PW_FIRST_ATTEMPT_TIMEOUT; fi
  echo "Playwright $phase: attempt $attempt/$ATTEMPTS (limit ${current}s)"
  run_attempt "$current" && exit 0
  echo "::warning title=INFRA: Playwright $phase attempt $attempt/$ATTEMPTS failed::Runner or mirror failure during installation."
  [ "$attempt" -lt "$ATTEMPTS" ] || break
  if [ "$phase" = deps ]; then release_apt; fi
  sleep $((attempt * RETRY_DELAY))
done
exit 1
