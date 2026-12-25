# 効果音・BGMの出どころ

## 効果音（OpenGameArt・CC0）

CC0のため表記は必須ではありませんが、出どころを残しています。音源は `assets/audio/se/` に mp3 で入っています（長さ2.5秒まで・モノラル）。

| ゲーム内の場面（FX） | 音源ファイル | パック | 作者 |
|---|---|---|---|
| ZONE（範囲魔法） | spell_01 | 80 CC0 RPG SFX | rubberduck |
| SUMMON（召喚） | stones_01 | 80 CC0 RPG SFX | rubberduck |
| AR（ライフル射撃） | shot_01 | 100 CC0 SFX | rubberduck |
| SR（狙撃） | shot_02 | 100 CC0 SFX | rubberduck |
| blade（近接） | blade_01 | 80 CC0 RPG SFX | rubberduck |
| enemy（敵の攻撃） | grunt_01 | 80 CC0 creature SFX | rubberduck |
| hit（命中） | hit_01 | 100 CC0 SFX | rubberduck |
| cover（被弾・防御） | wood_hit_01 | 100 CC0 wood and metal SFX | rubberduck |
| reload（リロード） | metal_close_01 | 100 CC0 wood and metal SFX | rubberduck |
| skill（スキル） | spell_fire_01 | 80 CC0 RPG SFX | rubberduck |
| card（カード選択） | book_02 | 80 CC0 RPG SFX | rubberduck |
| over（ゲームオーバー） | creature_die_01 | 80 CC0 RPG SFX | rubberduck |
| coin（コイン） | item_coins_01 | 80 CC0 RPG SFX | rubberduck |
| recruitScan（募集・読み取り） | key_open_01 | 100 CC0 SFX | rubberduck |
| recruitVerify（募集・確認） | lock_02 | 80 CC0 RPG SFX | rubberduck |
| recruitLock（募集・確定） | chain_01 | 80 CC0 RPG SFX | rubberduck |
| recruitPickupLock（ピックアップ確定） | item_gem_01 | 80 CC0 RPG SFX | rubberduck |
| recruitR（R） | item_misc_02 | 80 CC0 RPG SFX | rubberduck |
| recruitSR（SR） | item_gem_02 | 80 CC0 RPG SFX | rubberduck |
| recruitSSR（SSR） | spell_fire_07 | 80 CC0 RPG SFX | rubberduck |
| loginChime（ログインボーナス） | bell_01 | 100 CC0 SFX | rubberduck |
| loginPen（赤丸を描く） | paper_01 | 100 CC0 SFX | rubberduck |

- 出典一覧（参照元）：https://yama1206.github.io/satomori/snd/SOURCES.md
- 上の表に出てこない音は、従来どおり `js/audio/audio.js` の合成音です。

## BGM（PeriTune）

音楽：PeriTune（ゲーム内の設定画面と音量パネルに表示）

| 場面 | 曲名 | 公開日 | 元ページ | ライセンス |
|---|---|---|---|---|
| メニュー・学園 | Odyssey | 2015/09/19 | https://peritune.com/blog/2015/09/19/odyssey/ | CC BY 4.0（2026年3月以前の曲） |
| 戦闘 | Magic Skirmish（loop版） | 2024/09/27 | https://peritune.com/blog/2024/09/27/magic_skirmish/ | CC BY 4.0（2026年3月以前の曲） |
| ボス戦 | Sacred Rite | 2024/11/07 | https://peritune.com/blog/2024/11/07/sacred_rite/ | CC BY 4.0（2026年3月以前の曲） |

- 2026年3月以降の曲は、利用規約が独自規約に変わったため使っていません。
- 和風の曲（Michikusa3・Ancient Gust・Kengeki）から、学園ものファンタジーに合う曲へ差し替えた（v0.7.292）。
- 参照元：規約変更のお知らせ https://peritune.com/blog/2026/03/01/terms-update/
- CC BY 4.0 の曲は、クレジット「音楽：PeriTune」を表示しています。
- 音源ファイルは `assets/audio/bgm/` に mp3 で入っています（menu.mp3 / battle.mp3 / boss.mp3）。
