#!/usr/bin/env bash
# 使い方: tools/release.sh 0.7.67
# 版の番号を js/version.js・index.html（表示と読み込み番号 ?v=）へ一括で書き込み、確かめる。
set -euo pipefail
cd "$(dirname "$0")/.."

NEW="${1:?版の番号を指定してください（例: 0.7.67）}"
if [[ ! "$NEW" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "版の番号は 0.0.0 の形で指定してください: $NEW" >&2
  exit 1
fi

sed -i -E "s/window\.APP_VERSION='[0-9.]+'/window.APP_VERSION='$NEW'/" js/version.js
sed -i -E "s/\?v=[0-9.]+/?v=$NEW/g" index.html
sed -i -E "s/(<span class=\"title-version\">v)[0-9.]+(<\/span>)/\1$NEW\2/" index.html

tools/check-version.sh
echo "版を $NEW に揃えました。コミットしてプッシュしてください。"
