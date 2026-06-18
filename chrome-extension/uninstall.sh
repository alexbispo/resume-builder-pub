#!/usr/bin/env bash
# Removes the native messaging host registration for Resume Builder.
set -euo pipefail

NM_DIR="${HOME}/Library/Application Support/Google/Chrome/NativeMessagingHosts"
TARGET="${NM_DIR}/com.resumebuilder.host.json"

if [ -f "$TARGET" ]; then
  rm "$TARGET"
  echo "✅ Native host unregistered: ${TARGET}"
else
  echo "ℹ️  Host manifest not found (already uninstalled or never registered)."
fi
