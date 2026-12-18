#!/bin/sh
# Install only the reviewed local preview tarball. No remote bootstrap.
set -eu
if [ "$#" -ne 2 ]; then
  echo "Usage: sh install.sh /absolute/path/to/preview.tgz EXPECTED_SHA256" >&2
  exit 2
fi
case "$1" in /*.tgz) ;; *) echo "Provide an absolute path to a local .tgz" >&2; exit 2;; esac
[ -f "$1" ] || { echo "Preview tarball not found" >&2; exit 2; }
case "$2" in *[!0-9a-f]*|'') echo "Expected a lowercase SHA-256" >&2; exit 2;; esac
[ "${#2}" -eq 64 ] || exit 2
actual=$(shasum -a 256 < "$1" | cut -d' ' -f1)
[ "$actual" = "$2" ] || { echo "Tarball digest mismatch; nothing installed" >&2; exit 1; }
npm install -g --prefix "${CLAWDBOT_INSTALL_PREFIX:-$HOME/.local}" --ignore-scripts --offline --no-audit --no-fund "$1"
