#!/usr/bin/env bash
# Checks a deployed copy of Sexton (clean paths: /sexton/, /sexton/table, /sexton/sat/27378). Usage: ./scripts/smoke-cloud-run.sh https://your-service-url
# Exits non-zero if any check fails. It only reads: GET and HEAD requests.
set -u

BASE="${1:-}"
if [ -z "$BASE" ]; then
  echo "Usage: $0 SERVICE_URL (for example the address that scripts/deploy-cloud-run.sh prints)" >&2
  exit 2
fi
BASE="${BASE%/}"
fail=0

# Prints the first response header named $2 (case-insensitive) for $1, without the line ending.
header() {
  curl -sS -o /dev/null -D - --max-time 30 "$1" | tr -d '\r' | awk -v h="$(printf '%s' "$2" | tr 'A-Z' 'a-z')" 'BEGIN{FS=": "} tolower($1)==h {sub(/^[^:]*: /,""); print; exit}'
}
status() { curl -sS -o /dev/null -w '%{http_code}' --max-time 30 "$1"; }
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1" >&2; fail=1; }
expect() { # expect LABEL ACTUAL WANTED-REGEX
  if printf '%s' "$2" | grep -Eq "$3"; then ok "$1 ($2)"; else bad "$1: got '$2', wanted /$3/"; fi
}

# 1. The bare host redirects to the site.
expect "/ is a 302" "$(status "$BASE/")" '^302$'
expect "/ goes to /sexton/" "$(header "$BASE/" location)" '^(.*)/sexton/$'

# 2. /sexton gets its slash.
expect "/sexton is a 301" "$(status "$BASE/sexton")" '^301$'

# 3. The home page is HTML, never cached, and carries the security headers.
expect "/sexton/ status" "$(status "$BASE/sexton/")" '^200$'
expect "/sexton/ content type" "$(header "$BASE/sexton/" content-type)" '^text/html'
expect "/sexton/ cache" "$(header "$BASE/sexton/" cache-control)" 'no-cache'
expect "/sexton/ nosniff" "$(header "$BASE/sexton/" x-content-type-options)" '^nosniff$'
expect "/sexton/ referrer policy" "$(header "$BASE/sexton/" referrer-policy)" '^strict-origin-when-cross-origin$'

# 4. The register and the share picture.
expect "/sexton/register.json status" "$(status "$BASE/sexton/register.json")" '^200$'
expect "/sexton/register.json content type" "$(header "$BASE/sexton/register.json" content-type)" '^application/json'
expect "/sexton/og-cover.png status" "$(status "$BASE/sexton/og-cover.png")" '^200$'

# 5. One built script from /sexton/assets/ is found, and kept for a year.
JS="$(curl -sS --max-time 30 "$BASE/sexton/" | grep -Eo 'assets/[^"]+\.js' | head -n 1)"
if [ -z "$JS" ]; then
  bad "no assets/*.js file is named in /sexton/"
else
  expect "/sexton/$JS status" "$(status "$BASE/sexton/$JS")" '^200$'
  expect "/sexton/$JS cache" "$(header "$BASE/sexton/$JS" cache-control)" 'max-age=31536000'
fi

# 6. A deep link loads the app: the page for one satellite is the home page's HTML, with a 200.
expect "/sexton/sat/27378 status" "$(status "$BASE/sexton/sat/27378")" '^200$'
expect "/sexton/sat/27378 content type" "$(header "$BASE/sexton/sat/27378" content-type)" '^text/html'

# 7. A file that does not exist is a 404, never the home page.
expect "a missing file is a 404" "$(status "$BASE/sexton/assets/no-such-file.js")" '^404$'
expect "a missing data file is a 404" "$(status "$BASE/sexton/no-such-file.json")" '^404$'

if [ "$fail" -ne 0 ]; then
  echo "Smoke check FAILED." >&2
  exit 1
fi
echo "Smoke check passed."
