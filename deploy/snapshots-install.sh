#!/usr/bin/env bash
# Reads a tar of product snapshots on stdin and puts it in the site's __snapshots/ folder in one step.
set -euo pipefail
DOMAIN="${DOMAIN:-zabely.com}"
PHP=$(command -v php)
DOCROOT=""
if command -v uapi >/dev/null; then
  DOCROOT=$(uapi --output=json DomainInfo single_domain_data domain="$DOMAIN" 2>/dev/null | $PHP -r '$j=json_decode(stream_get_contents(STDIN),true); echo $j["result"]["data"]["documentroot"] ?? "";' || true)
fi
[ -n "$DOCROOT" ] && [ -f "$DOCROOT/index.php" ] || { echo "document root for $DOMAIN not found"; exit 1; }
NEW="$DOCROOT/__snapshots.incoming"
rm -rf "$NEW" && mkdir -p "$NEW"
tar -xf - -C "$NEW"
[ -d "$NEW/product" ] || { echo "no snapshots received"; rm -rf "$NEW"; exit 1; }
rm -rf "$DOCROOT/__snapshots.previous"
if [ -d "$DOCROOT/__snapshots" ]; then mv "$DOCROOT/__snapshots" "$DOCROOT/__snapshots.previous"; fi
mv "$NEW" "$DOCROOT/__snapshots"
rm -rf "$DOCROOT/__snapshots.previous"
echo "snapshots installed: $(ls "$DOCROOT/__snapshots/product" | wc -l) products"
