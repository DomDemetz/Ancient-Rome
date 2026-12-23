#!/bin/sh
# Publishes the atlas to https://ancient-rome.pages.dev (Cloudflare Pages).
# Needs `npx wrangler login` once, and Node 22.19 or newer for wrangler:
#   PATH=/opt/homebrew/bin:$PATH sh scripts/publish.sh
set -eu
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then
  echo "Commit first: what is live should be a commit." >&2
  exit 1
fi
npm run lint
npm test
npm run build
npm run validate
npm run validate:entities
npx --yes wrangler@4 pages deploy --branch main
