#!/bin/sh
# Build the Astro app, then copy the legacy site files (still at the repo root) into the output
# without overwriting anything Astro made. Output: app/dist
set -e
cd "$(dirname "$0")"
npm ci
npm audit
node --test scripts/hover-nav.test.mjs scripts/soundcloud.test.mjs
command -v ffmpeg || (sudo apt-get update && sudo apt-get install -y ffmpeg)
npm run build
for f in CNAME favicon.ico portfolio.html projects.html fonts img css js dist portfolio blog; do
  [ -e "../$f" ] && cp -rn "../$f" dist/ || true
done

python3 scripts/preview.py > /tmp/preview.log 2>&1 &
server=$!
trap 'kill "$server"' EXIT
export CHROMIUM_PATH=$(command -v google-chrome)
failed=0
for test in presentation nav:pixels; do
  npm run "test:$test" -- http://127.0.0.1:4321 || failed=1
done
exit "$failed"
