#!/usr/bin/env bash
# Run every project's test suite. Python projects use pytest (tests/ dir),
# Node projects use the built-in runner (test/ dir). Exits non-zero on any failure.
set -uo pipefail
cd "$(dirname "$0")"

fail=0
pass_count=0

# content-analytics needs its seed dataset present before tests run
[ -f 07-content-analytics/data/posts.json ] || node 07-content-analytics/scripts/seed.mjs >/dev/null 2>&1

for d in */; do
  d=${d%/}
  if [ -d "$d/tests" ]; then
    echo "── python: $d"
    if (cd "$d" && python3 -m pytest -q); then pass_count=$((pass_count+1)); else fail=1; fi
  elif [ -d "$d/test" ] && [ -f "$d/package.json" ]; then
    echo "── node:   $d"
    if (cd "$d" && node --test); then pass_count=$((pass_count+1)); else fail=1; fi
  fi
done

echo
if [ "$fail" -eq 0 ]; then echo "✓ all $pass_count suites passed"; else echo "✗ some suites failed"; fi
exit $fail
