#!/bin/bash
#
# Build a double-clickable macOS app bundle, "Meal Prep.app", that launches the
# Meal Prep app (boots the server + opens the browser). The bundle bakes in the
# absolute paths to this repo and to your `node`, so it works when launched from
# Finder/Dock (where PATH is minimal).
#
# Usage:
#   bash bin/make-macos-app.sh                 # build into the repo root
#   bash bin/make-macos-app.sh --install       # also copy to /Applications
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SCRIPT_DIR/.." && pwd)"

# Resolve node + its bin dir (so the bundle can find node/npm/npx under Finder).
NODE_PATH="$(command -v node || true)"
if [ -z "$NODE_PATH" ]; then
  echo "✗ node not found on PATH. Install Node 18+ and try again." >&2
  exit 1
fi
NODE_BIN="$(cd "$(dirname "$NODE_PATH")" && pwd)"

APP_NAME="Meal Prep"
APP="$REPO/$APP_NAME.app"
MACOS_DIR="$APP/Contents/MacOS"
RES_DIR="$APP/Contents/Resources"

echo "▸ Building $APP"
echo "  repo:     $REPO"
echo "  node bin: $NODE_BIN"

rm -rf "$APP"
mkdir -p "$MACOS_DIR" "$RES_DIR"

# Info.plist — a regular (Dock-visible) app.
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>$APP_NAME</string>
  <key>CFBundleDisplayName</key><string>$APP_NAME</string>
  <key>CFBundleIdentifier</key><string>com.local.meal-prep</string>
  <key>CFBundleVersion</key><string>1.0.0</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>CFBundleExecutable</key><string>MealPrep</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>LSMinimumSystemVersion</key><string>10.13</string>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST

# Executable: set PATH so node/npm/npx resolve under Finder, then run the
# launcher in the foreground (exec → signals/Quit reach node directly, which
# shuts the server down cleanly).
cat > "$MACOS_DIR/MealPrep" <<LAUNCH
#!/bin/bash
export PATH="$NODE_BIN:\$PATH"
cd "$REPO"
exec "$NODE_BIN/node" "$REPO/bin/meal-prep.mjs" "\$@"
LAUNCH
chmod +x "$MACOS_DIR/MealPrep"

# Optional icon: drop a 1024×1024 PNG at bin/app-icon.png to get a custom icon.
ICON_SRC="$SCRIPT_DIR/app-icon.png"
if [ -f "$ICON_SRC" ] && command -v iconutil >/dev/null 2>&1 && command -v sips >/dev/null 2>&1; then
  echo "▸ Generating icon from $ICON_SRC"
  ICONSET="$(mktemp -d)/icon.iconset"; mkdir -p "$ICONSET"
  for size in 16 32 128 256 512; do
    sips -z $size $size       "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}.png"   >/dev/null
    sips -z $((size*2)) $((size*2)) "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
  done
  iconutil -c icns "$ICONSET" -o "$RES_DIR/icon.icns"
else
  echo "  (no custom icon — drop a PNG at bin/app-icon.png to add one)"
fi

# Refresh LaunchServices so Finder picks up the new bundle.
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP" 2>/dev/null || true

echo "✓ Built \"$APP_NAME.app\""

if [ "${1:-}" = "--install" ]; then
  echo "▸ Copying to /Applications…"
  rm -rf "/Applications/$APP_NAME.app"
  cp -R "$APP" "/Applications/"
  echo "✓ Installed to /Applications/$APP_NAME.app"
fi

echo ""
echo "Double-click \"$APP_NAME.app\" (or run: open \"$APP\") to start the app."
