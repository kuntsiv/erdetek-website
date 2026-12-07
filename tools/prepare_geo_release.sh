#!/bin/sh
set -eu
[ "$#" -eq 3 ] || { echo "usage: $0 APPROVED_SITE_JSON NEW_DIR YYYY-MM-DD" >&2; exit 2; }
input=$1 output=$2 lastmod=$3
[ -f "$input" ] || { echo "input is not a file" >&2; exit 2; }
[ ! -e "$output" ] || { echo "candidate exists" >&2; exit 2; }
case "$lastmod" in ????-??-??) ;; *) echo "lastmod must be YYYY-MM-DD" >&2; exit 2 ;; esac
python3 -c 'from datetime import date; import sys; date.fromisoformat(sys.argv[1])' "$lastmod"
before=$(sha256sum "$input" | cut -d ' ' -f 1)
mkdir -p "$(dirname "$output")"
python3 tools/build_agent_ready.py --output "$output" --site-json "$input" --lastmod "$lastmod"
after=$(sha256sum "$input" | cut -d ' ' -f 1)
[ "$before" = "$after" ] || { echo "input changed during build" >&2; exit 1; }
[ -f "$output/content/site.json" ] || { echo "candidate lacks content/site.json" >&2; exit 1; }
candidate=$(sha256sum "$output/content/site.json" | cut -d ' ' -f 1)
[ "$before" = "$candidate" ] || { echo "candidate differs from approved input" >&2; exit 1; }
python3 tools/check_agent_ready.py --site-dir "$output"
printf 'input_sha256=%s\ncandidate_content_site_json_sha256=%s\n' "$before" "$candidate"
