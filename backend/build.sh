#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  TARTARUS Engine — Build Script
#  Requires: cmake >= 3.20, Boost >= 1.81, a C++20 compiler
#  (GCC 12+ or Clang 14+)
# ─────────────────────────────────────────────────────────────
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"

echo "╔══════════════════════════════════════════╗"
echo "║       TARTARUS Engine — Build            ║"
echo "╚══════════════════════════════════════════╝"

# Detect package manager for dependency hints
if command -v apt-get &>/dev/null; then
  echo ""
  echo "Dependencies (Ubuntu/Debian):"
  echo "  sudo apt-get install -y cmake g++ libboost-all-dev libssl-dev"
  echo ""
elif command -v brew &>/dev/null; then
  echo ""
  echo "Dependencies (macOS/Homebrew):"
  echo "  brew install cmake boost openssl"
  echo ""
fi

mkdir -p "$BUILD_DIR"
cd "$BUILD_DIR"

echo "[1/3] Configuring (Release)..."
cmake "$SCRIPT_DIR" \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_EXPORT_COMPILE_COMMANDS=ON

echo "[2/3] Building..."
cmake --build . --parallel "$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)"

echo "[3/3] Done!"
echo ""
echo "Run the engine:"
echo "  $BUILD_DIR/tartarus"
echo ""
echo "Then start the terminal:"
echo "  cd ../terminal && npm install && npm run dev"