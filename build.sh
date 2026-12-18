#!/bin/sh
# Concatenates src/ into the single self-contained index.html deliverable.
set -e
export LC_ALL=C # fixed file order (07_dynamic.js before 07b_ambient.js) whatever the machine's locale
cd "$(dirname "$0")"
{
  cat src/00_head.html
  for f in src/*.js; do printf '\n// ===== %s =====\n' "$(basename "$f")"; cat "$f"; done
  cat src/99_tail.html
} > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
