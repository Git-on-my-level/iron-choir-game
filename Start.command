#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is needed for MCP. Open PLAY.html to play offline without it."
  read -r _
  exit 1
fi
node server/bridge.cjs
