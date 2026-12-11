#!/usr/bin/env bash
# 版の番号が全部そろっているかを確かめる（ずれていれば失敗する）。
set -euo pipefail
cd "$(dirname "$0")/.."

CORE=$(grep -oE "APP_VERSION='[0-9.]+'" js/version.js | grep -oE "[0-9.]+")
TITLE=$(grep -oE 'class="title-version">v[0-9.]+' index.html | grep -oE "[0-9.]+$")
mapfile -t QUERIES < <(grep -oE '\?v=[0-9.]+' index.html | grep -oE "[0-9.]+$" | sort -u)

fail=0
if [[ "$TITLE" != "$CORE" ]]; then
  echo "NG: 表示の版 ($TITLE) と js/version.js ($CORE) がずれています" >&2; fail=1
fi
if [[ ${#QUERIES[@]} -ne 1 || "${QUERIES[0]}" != "$CORE" ]]; then
  echo "NG: 読み込み番号 (?v=) が版 $CORE と一致していません: ${QUERIES[*]}" >&2; fail=1
fi
if [[ $fail -ne 0 ]]; then
  echo "tools/release.sh $CORE で揃えてください。" >&2
  exit 1
fi
echo "版の番号はすべて $CORE で揃っています。"
