#!/usr/bin/env bash
# Registers the native messaging host for the Resume Builder Chrome extension.
# Usage: ./install.sh <extension-id>
#
# Get your Extension ID from chrome://extensions after loading the extension unpacked.
set -euo pipefail

# ── Argument validation ────────────────────────────────────────────────────

EXTENSION_ID="${1:-}"
if [ -z "$EXTENSION_ID" ]; then
  echo "Usage: $0 <extension-id>"
  echo ""
  echo "To get your extension ID:"
  echo "  1. Go to chrome://extensions"
  echo "  2. Enable Developer Mode (top-right toggle)"
  echo "  3. Click 'Load unpacked' and select this chrome-extension/ folder"
  echo "  4. Copy the ID shown under the extension name"
  exit 1
fi

# ── Prerequisites ──────────────────────────────────────────────────────────

if ! command -v node &>/dev/null; then
  echo "❌ Node.js not found. Install from https://nodejs.org (v18+)"
  exit 1
fi

NODE_VERSION=$(node --version)
echo "✔ Node.js ${NODE_VERSION}"

# ── Paths ──────────────────────────────────────────────────────────────────

# Resolve the real absolute path of this script's directory, even when called
# from a different working directory (e.g. cd .. && ./chrome-extension/install.sh).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOST_JS="${SCRIPT_DIR}/native-host/host.js"
TEMPLATE="${SCRIPT_DIR}/native-host/com.resumebuilder.host.json"
NM_DIR="${HOME}/Library/Application Support/Google/Chrome/NativeMessagingHosts"
TARGET="${NM_DIR}/com.resumebuilder.host.json"

if [ ! -f "$HOST_JS" ]; then
  echo "❌ host.js not found at: ${HOST_JS}"
  exit 1
fi

if [ ! -f "$TEMPLATE" ]; then
  echo "❌ host manifest template not found at: ${TEMPLATE}"
  exit 1
fi

# ── Make host executable ──────────────────────────────────────────────────

chmod +x "$HOST_JS"
echo "✔ Made host.js executable"

# ── Generate the host manifest ────────────────────────────────────────────

mkdir -p "$NM_DIR"

# Use sed to inject the absolute host path and extension ID into the template.
# sed is always available on macOS; envsubst is not (requires homebrew/coreutils).
sed \
  -e "s|__HOST_PATH__|${HOST_JS}|g" \
  -e "s|__EXTENSION_ID__|${EXTENSION_ID}|g" \
  "$TEMPLATE" > "$TARGET"

echo "✔ Native host manifest written to:"
echo "  ${TARGET}"

# ── Print the generated manifest for verification ────────────────────────

echo ""
echo "Manifest contents:"
cat "$TARGET"

# ── Final instructions ────────────────────────────────────────────────────

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅  Native host registered successfully!"
echo ""
echo "Next steps:"
echo "  1. Open the extension Options (click the 📄 icon → ⚙️ Configurações)"
echo "  2. Set the resume-builder project path"
echo "  3. Set your LinkedIn PDF path"
echo "  4. Click 'Testar conexão' to verify the host responds"
echo "  5. Select job text on any website and click '📄 Gerar currículo'"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
