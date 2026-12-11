# 迎撃学園（Defense Rogue）ファイル構成

以前は1つの HTML（defense_game.html）に全部入っていたため、今は役割ごとに分けています。

## 構成

- `index.html`：画面の骨組み（HTML）。読み込むCSSとJSの順番もここに書いてあります。
- `css/style.css`：見た目（スタイル）。
- `js/`：処理。ファイルは `index.html` に書いた順に読み込まれ、すべて同じ変数空間を共有します。
  - `boot.js`：起動時の設定
  - `core/random.js`：乱数（シード共有）
  - `core/save.js`：セーブ・読み込み
  - `core/run.js`：ラン（1回の挑戦）の管理
  - `data/weapons.js`：武器種
  - `data/phase-cards.js`：フェーズ強化カード
  - `data/chapters.js`：章・ステージ・ストーリーのデータ
  - `ui/menu.js`：メニューと各画面
  - `audio/audio.js`：BGM・効果音（音源不要）
  - `ai-assist.js`：AI補助（仲間の行動）
  - `battle/battle.js`：戦闘の更新処理
  - `render.js`：描画
  - `coop/netplay.js`：協力プレイ（PeerJS）
  - `input/touch-and-loop.js`：操作（スマホ含む）と毎フレームのループ
- `assets/images/`：画像。フォルダ名はデータの名前から付けてあります（例：`school-skins/shizuku-src.webp`）。
- `assets/ssr`・`event`・`campus`・`battle`：既存の画像・動画素材。

## 変更するときの注意

- 画像は `assets/images/...` のパスで指定します。JS に `data:image/...` を直接書かないでください。
- JS を変えたら `node --check js/対象.js` で構文を確かめます。
- 協力プレイの同期は、保存項目を増やしたり減らしたりすると参加側が止まります。項目を変えたら、同期の検査（applySnapshot）も必ず直してください。
- 読み込み順を変えると動かなくなることがあります。新しいJSを足すときは `index.html` の `<script>` の並びを確かめてください。

## 版の上げ方（古いファイルを読まないため）

- 版を上げるときは、必ず `tools/release.sh 0.7.67` のように番号を指定して実行します。`js/version.js`・`index.html` の表示と読み込み番号（`?v=`）がまとめて書き換わります。
- `tools/check-version.sh` で番号がそろっているかを確かめられます。コミット前には `.githooks/pre-commit` がこれを自動で実行します（`git config core.hooksPath .githooks` を一度だけ設定済み）。
- 起動時、`js/boot.js` がキャッシュを使わずに `index.html` を取り直し、版が違えば新しい版で開き直します。
- 画像は、同じファイル名で中身を差し替えないでください。ブラウザに古い画像が残ることがあります。差し替えるときは新しいファイル名にします（例：`braid.webp` → `braid-2.webp`）。

## 互換の入口

- `defense_game.html`：古いURLで開けるように残した転送用ページです。`index.html` に移動します。中身のゲームは入っていません。
