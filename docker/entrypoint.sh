#!/bin/sh
set -e
mkdir -p /app/data /app/logs
node dist/scripts/build-index.js || true
exec "$@"