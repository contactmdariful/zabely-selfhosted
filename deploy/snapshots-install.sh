#!/usr/bin/env bash
# Reads a tar of snapshots on stdin and adds them to the site's __snapshots/ folder.
# Merges: a page whose new snapshot failed keeps its previous one (Laravel shows a snapshot only while it still
# matches today's product and settings, so an older file is never shown out of date). Each file is replaced
# atomically (written next to it, then renamed).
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
if [ -z "$(find "$NEW" -type f -name '*.json' | head -1)" ]; then echo "no snapshots received"; rm -rf "$NEW"; exit 1; fi
DEST="$DOCROOT/__snapshots"
mkdir -p "$DEST/product"
# (No process substitution: this host has no /dev/fd.)
LIST=$(mktemp)
(cd "$NEW" && find . -type f -name '*.json') > "$LIST"
n=0
while IFS= read -r rel; do
  rel="${rel#./}"
  mkdir -p "$(dirname "$DEST/$rel")"
  cp "$NEW/$rel" "$DEST/$rel.tmp" && mv -f "$DEST/$rel.tmp" "$DEST/$rel"
  n=$((n+1))
done < "$LIST"
rm -f "$LIST"
rm -rf "$NEW"
echo "snapshots installed: $n new; on the site now: $(ls "$DEST/product" | wc -l) products$([ -f "$DEST/home.json" ] && echo ' + home')"
