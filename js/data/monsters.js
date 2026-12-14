// ---- モンスター50種（デザイン案）----
// tier: 一般 / 上級 / 中ボス / 大ボス
// group: 獣・爬虫類・昆虫・節足・水棲・植物・魔物・精霊 など（見た目の系統）
// move: 移動の仕方　attack: 攻撃の仕方（デザイン案どおり）
// base: 既存の敵の型（normal / fast / tank）。balance は今のところこの型で決める。
// art: 絵はまだない。絵ができたら assets/monsters/<key>.webp を置く。
// 出現先は docs/monsters.md を参照。
// art: assets/monsters/ の画像（シートから切り出したもの）。
// behavior: 攻撃パターン（下の MONSTER_BEHAVIOR）。ホストが戦闘中に使う（ゲスト側の計算には関係しない）。
// hpMul / spdMul / atkMul / ivMul: 元の型（base）の基礎値に掛ける倍率（仕様表：tools 外の monster-stats.md）。
// moveKey: 移動パターン（下の MOVE_PATTERNS）。新しい動きは MOVE_PATTERNS に1つ足して、ここでキーを指定する。

// 行動の型。ivMul は攻撃間隔の倍率、他は型ごとの違い。一度に撃つ弾は増やしすぎない。
const MONSTER_BEHAVIOR={
  charge:{ivMul:1,dash:2.2},                 // 突進：撃つと一時的に速く降りてくる
  armor:{ivMul:1.1},                         // 硬い：体力は敵ごとの hpMul で決める
  fan:{ivMul:1.6,spread:[-.2,0,.2],shotMul:.5}, // 扇状に3発（1発の威力は半分。撃つ間隔は長め）
  wave:{ivMul:1,sway:2.6},                   // 蛇行・跳躍：横の揺れが大きい
  barrage:{ivMul:.8},                        // 連射：撃つ間隔が少しだけ短い
  homing:{ivMul:1.2,homing:true},            // 追尾：弾が近くの味方へ曲がる
};

// 移動パターン。speed：進む速さの倍率、sway：左右の揺れの倍率、leap：止まって跳ぶ動き（period：1回の周期秒、air：跳んでいる割合。跳んでいる間だけ進む）。
// 新しい動きを足すときは、ここに1行足す（例：burrow: {speed:.9, sway:.4}）。
// 未実装の動き（burrow・teleport・morph）は、今は歩行と同じ動きになる。
const MOVE_PATTERNS={
  walk:{},
  hop:{sway:0,speed:.6,leap:{period:1.1,air:.5}},
  roll:{speed:1.15},
  snake:{sway:1.8},
  fly:{sway:1.3},
  float:{sway:1.5,speed:.8},
  swim:{sway:1.2,speed:.95},
  sidestep:{sway:2.0},
  crawl:{speed:.85,sway:.6},
  rooted:{speed:0},
  burrow:{},
  teleport:{},
  morph:{},
};
const movePatternOf=id=>MOVE_PATTERNS[MONSTERS[id-1]?.moveKey]??MOVE_PATTERNS.walk;
const monsterStat=(id,key)=>MONSTERS[id-1]?.[key]??1;

const MONSTERS=[
  {id:1,name:'バッファロー',tier:'中ボス',group:'獣',move:'四足歩行',attack:'猛突進',base:'fast',behavior:'charge',hpMul:1.60,spdMul:1.00,atkMul:1.50,ivMul:1.00,moveKey:'walk',art:'assets/monsters/01-gyukakuugyu.webp'},
  {id:2,name:'サイ',tier:'中ボス',group:'獣',move:'四足歩行',attack:'正面防御・体当たり',base:'tank',behavior:'armor',hpMul:1.20,spdMul:0.90,atkMul:1.00,ivMul:1.00,moveKey:'walk',art:'assets/monsters/02-ganyoisai.webp'},
  {id:3,name:'イノシシ',tier:'一般',group:'獣',move:'四足歩行',attack:'連続突進',base:'fast',behavior:'charge',hpMul:1.00,spdMul:1.00,atkMul:1.00,ivMul:1.00,moveKey:'walk',art:'assets/monsters/03-hagabaiinoshishi.webp'},
  {id:4,name:'オオカミ',tier:'一般',group:'獣',move:'四足歩行',attack:'高速移動・連続噛みつき',base:'fast',behavior:'barrage',hpMul:0.80,spdMul:1.15,atkMul:0.90,ivMul:0.90,moveKey:'walk',art:'assets/monsters/04-fuuretsuo.webp'},
  {id:5,name:'ゴリラ',tier:'中ボス',group:'獣',move:'二足歩行',attack:'地面叩きつけ',base:'normal',behavior:'fan',hpMul:1.50,spdMul:0.90,atkMul:1.40,ivMul:1.10,moveKey:'walk',art:'assets/monsters/05-gouwanzaru.webp'},
  {id:6,name:'シカ',tier:'一般',group:'獣',move:'四足歩行',attack:'広範囲なぎ払い',base:'normal',behavior:'fan',hpMul:1.00,spdMul:1.10,atkMul:1.00,ivMul:1.00,moveKey:'walk',art:'assets/monsters/06-senshika.webp'},
  {id:7,name:'クマ',tier:'中ボス',group:'獣',move:'四足歩行',attack:'強力な引っかき',base:'normal',behavior:'armor',hpMul:1.60,spdMul:0.85,atkMul:1.50,ivMul:1.10,moveKey:'walk',art:'assets/monsters/07-tessoukuma.webp'},
  {id:8,name:'ウサギ',tier:'一般',group:'獣',move:'跳躍',attack:'跳躍・飛び蹴り',base:'fast',behavior:'wave',hpMul:0.80,spdMul:1.00,atkMul:1.00,ivMul:1.00,moveKey:'hop',art:'assets/monsters/08-choukyakuusagi.webp'},
  {id:9,name:'センザンコウ',tier:'一般',group:'獣',move:'丸まって転がる',attack:'転がり突撃',base:'normal',behavior:'charge',hpMul:1.30,spdMul:1.00,atkMul:1.20,ivMul:1.00,moveKey:'roll',art:'assets/monsters/09-sakoukeisanzoku.webp'},
  {id:10,name:'ゾウ',tier:'中ボス',group:'獣',move:'四足歩行',attack:'吸い寄せ・吹き飛ばし',base:'normal',behavior:'wave',hpMul:1.80,spdMul:0.80,atkMul:1.30,ivMul:1.20,moveKey:'walk',art:'assets/monsters/10-kyobizou.webp'},
  {id:11,name:'カエル',tier:'一般',group:'両生類',move:'跳躍',attack:'舌による捕獲',base:'normal',behavior:'wave',hpMul:0.90,spdMul:1.00,atkMul:1.00,ivMul:1.00,moveKey:'hop',art:'assets/monsters/11-donumagaeru.webp'},
  {id:12,name:'ヘビ',tier:'一般',group:'爬虫類',move:'蛇行',attack:'二方向同時攻撃',base:'normal',behavior:'fan',hpMul:0.90,spdMul:1.00,atkMul:1.00,ivMul:1.00,moveKey:'snake',art:'assets/monsters/12-soukubihebi.webp'},
  {id:13,name:'カメ',tier:'中ボス',group:'爬虫類',move:'四足歩行',attack:'防御・地響き',base:'tank',behavior:'armor',hpMul:1.50,spdMul:0.60,atkMul:1.00,ivMul:1.10,moveKey:'walk',art:'assets/monsters/13-jokoukame.webp'},
  {id:14,name:'ワニ',tier:'一般',group:'爬虫類',move:'四足歩行',attack:'噛みつき・回転攻撃',base:'normal',behavior:'fan',hpMul:1.10,spdMul:0.95,atkMul:1.10,ivMul:1.00,moveKey:'walk',art:'assets/monsters/14-retsugakuwani.webp'},
  {id:15,name:'カメレオン',tier:'上級',group:'爬虫類',move:'四足歩行',attack:'透明化・舌攻撃',base:'normal',behavior:'wave',hpMul:1.20,spdMul:1.00,atkMul:1.10,ivMul:1.00,moveKey:'walk',art:'assets/monsters/15-genisaitokage.webp'},
  {id:16,name:'エリマキトカゲ',tier:'中ボス',group:'爬虫類',move:'二足歩行',attack:'火炎放射',base:'normal',behavior:'fan',hpMul:1.50,spdMul:0.90,atkMul:1.20,ivMul:1.10,moveKey:'walk',art:'assets/monsters/16-honoeringuryu.webp'},
  {id:17,name:'プテラノドン',tier:'上級',group:'爬虫類',move:'飛行',attack:'空中急降下',base:'fast',behavior:'charge',hpMul:1.30,spdMul:1.00,atkMul:1.40,ivMul:1.00,moveKey:'fly',art:'assets/monsters/17-kanmuyoku.webp'},
  {id:18,name:'サンショウウオ',tier:'上級',group:'両生類',move:'四足歩行',attack:'毒液散布・自己再生',base:'normal',behavior:'armor',hpMul:1.30,spdMul:0.70,atkMul:1.00,ivMul:1.00,moveKey:'walk',art:'assets/monsters/18-dokusaiyamasouo.webp'},
  {id:19,name:'クワガタ',tier:'一般',group:'昆虫',move:'六脚歩行',attack:'挟み込み',base:'normal',behavior:'fan',hpMul:1.10,spdMul:0.90,atkMul:1.20,ivMul:1.00,moveKey:'walk',art:'assets/monsters/19-oogaki.webp'},
  {id:20,name:'カマキリ',tier:'一般',group:'昆虫',move:'六脚歩行',attack:'高速斬撃',base:'fast',behavior:'barrage',hpMul:0.80,spdMul:1.10,atkMul:1.10,ivMul:0.90,moveKey:'walk',art:'assets/monsters/20-danhatoukarou.webp'},
  {id:21,name:'ムカデ',tier:'一般',group:'節足動物',move:'多足歩行',attack:'巻きつき・毒攻撃',base:'normal',behavior:'wave',hpMul:1.00,spdMul:0.90,atkMul:1.00,ivMul:1.00,moveKey:'snake',art:'assets/monsters/21-hyakusetsumukade.webp'},
  {id:22,name:'クモ',tier:'上級',group:'節足動物',move:'八脚歩行',attack:'糸による拘束',base:'normal',behavior:'wave',hpMul:0.90,spdMul:1.00,atkMul:0.90,ivMul:1.00,moveKey:'walk',art:'assets/monsters/22-meiitoguumo.webp'},
  {id:23,name:'スズメバチ',tier:'上級',group:'昆虫',move:'飛行',attack:'空中刺突',base:'fast',behavior:'charge',hpMul:0.80,spdMul:1.10,atkMul:1.10,ivMul:1.00,moveKey:'fly',art:'assets/monsters/23-raishinhachi.webp'},
  {id:24,name:'ガ',tier:'上級',group:'昆虫',move:'飛行',attack:'睡眠鱗粉',base:'normal',behavior:'fan',hpMul:0.90,spdMul:0.90,atkMul:0.80,ivMul:1.00,moveKey:'fly',art:'assets/monsters/24-genfungamo.webp'},
  {id:25,name:'カニ',tier:'上級',group:'甲殻類',move:'横歩き',attack:'横移動・挟撃',base:'tank',behavior:'armor',hpMul:1.30,spdMul:0.80,atkMul:1.00,ivMul:1.00,moveKey:'sidestep',art:'assets/monsters/25-sakkakukani.webp'},
  {id:26,name:'サソリ',tier:'中ボス',group:'節足動物',move:'四足歩行',attack:'毒針・地面突き',base:'normal',behavior:'fan',hpMul:1.50,spdMul:0.90,atkMul:1.40,ivMul:1.10,moveKey:'walk',art:'assets/monsters/26-gokubisasori.webp'},
  {id:27,name:'アンコウ',tier:'一般',group:'魚類',move:'遊泳',attack:'誘引・丸呑み',base:'normal',behavior:'wave',hpMul:1.20,spdMul:0.70,atkMul:1.20,ivMul:1.00,moveKey:'swim',art:'assets/monsters/27-shinenankou.webp'},
  {id:28,name:'タコ',tier:'一般',group:'頭足類',move:'触腕で移動',attack:'拘束・墨攻撃',base:'normal',behavior:'wave',hpMul:1.00,spdMul:0.90,atkMul:1.00,ivMul:1.00,moveKey:'swim',art:'assets/monsters/28-uzuwanjuutako.webp'},
  {id:29,name:'クラゲ',tier:'一般',group:'クラゲ',move:'浮遊',attack:'放電',base:'normal',behavior:'barrage',hpMul:0.90,spdMul:0.60,atkMul:1.00,ivMul:1.00,moveKey:'float',art:'assets/monsters/29-hurai-kurage.webp'},
  {id:30,name:'サメ',tier:'一般',group:'魚類',move:'高速遊泳',attack:'高速突進',base:'fast',behavior:'charge',hpMul:1.00,spdMul:1.20,atkMul:1.20,ivMul:1.00,moveKey:'swim',art:'assets/monsters/30-danchoushame.webp'},
  {id:31,name:'エイ',tier:'中ボス',group:'魚類',move:'浮遊',attack:'広範囲衝撃波',base:'tank',behavior:'fan',hpMul:1.60,spdMul:0.70,atkMul:1.20,ivMul:1.10,moveKey:'float',art:'assets/monsters/31-tensuiegi.webp'},
  {id:32,name:'シャコ',tier:'上級',group:'甲殻類',move:'遊泳',attack:'瞬間的な打撃',base:'fast',behavior:'barrage',hpMul:0.90,spdMul:1.00,atkMul:1.30,ivMul:0.90,moveKey:'swim',art:'assets/monsters/32-tsuchiken-ebi.webp'},
  {id:33,name:'トレント',tier:'一般',group:'植物',move:'根で歩行',attack:'根による拘束',base:'normal',behavior:'wave',hpMul:1.20,spdMul:0.60,atkMul:1.00,ivMul:1.00,moveKey:'crawl',art:'assets/monsters/33-hokonjuu.webp'},
  {id:34,name:'ウツボカズラ',tier:'一般',group:'植物',move:'固定・伸長',attack:'噛みつき・酸液',base:'normal',behavior:'barrage',hpMul:1.00,spdMul:0.20,atkMul:1.00,ivMul:0.90,moveKey:'rooted',art:'assets/monsters/34-kuijinka.webp'},
  {id:35,name:'ベニテングダケ',tier:'一般',group:'菌類',move:'ずんぐり移動',attack:'毒胞子散布',base:'normal',behavior:'fan',hpMul:1.10,spdMul:0.50,atkMul:1.00,ivMul:1.00,moveKey:'walk',art:'assets/monsters/35-dokuhoudake.webp'},
  {id:36,name:'サボテン',tier:'一般',group:'植物',move:'転がり',attack:'全方向針飛ばし',base:'normal',behavior:'fan',hpMul:1.20,spdMul:1.00,atkMul:0.90,ivMul:1.10,moveKey:'roll',art:'assets/monsters/36-harikyuusenjimbaru.webp'},
  {id:37,name:'ネナシカズラ',tier:'上級',group:'植物',move:'這い移動',attack:'伸縮する腕による攻撃',base:'normal',behavior:'wave',hpMul:1.30,spdMul:0.80,atkMul:1.20,ivMul:1.00,moveKey:'crawl',art:'assets/monsters/37-karamanjuu.webp'},
  {id:38,name:'ワタスゲ',tier:'一般',group:'植物',move:'浮遊',attack:'種子爆弾',base:'normal',behavior:'barrage',hpMul:0.80,spdMul:0.70,atkMul:0.90,ivMul:1.10,moveKey:'float',art:'assets/monsters/38-urawatasou.webp'},
  {id:39,name:'アメーバ',tier:'上級',group:'異形',move:'変形移動',attack:'分裂・合体',base:'normal',behavior:'armor',hpMul:1.40,spdMul:0.80,atkMul:1.00,ivMul:1.00,moveKey:'morph',art:'assets/monsters/39-nenekijuu.webp'},
  {id:40,name:'サイクロプス',tier:'大ボス',group:'魔物',move:'二足歩行',attack:'眼からの光線',base:'tank',behavior:'fan',hpMul:2.00,spdMul:0.70,atkMul:1.50,ivMul:1.20,moveKey:'walk',art:'assets/monsters/40-ichigankyojin.webp'},
  {id:41,name:'コウモリ',tier:'中ボス',group:'魔物',move:'飛行',attack:'骨の羽根を飛ばす',base:'fast',behavior:'homing',ranged:true,hpMul:1.00,spdMul:1.00,atkMul:1.00,ivMul:1.10,moveKey:'fly',art:'assets/monsters/41-kotsuyokuchou.webp'},
  {id:42,name:'ハリセンボン',tier:'上級',group:'魔物',move:'浮遊',attack:'追尾光線',base:'normal',behavior:'homing',ranged:true,hpMul:0.90,spdMul:0.90,atkMul:0.90,ivMul:1.00,moveKey:'float',art:'assets/monsters/42-fugenma.webp'},
  {id:43,name:'ミミズ',tier:'上級',group:'魔物',move:'地中移動',attack:'地中からの奇襲',base:'tank',behavior:'charge',hpMul:1.40,spdMul:1.00,atkMul:1.60,ivMul:1.20,moveKey:'burrow',art:'assets/monsters/43-ookuchijimushi.webp'},
  {id:44,name:'デュラハン',tier:'大ボス',group:'魔物',move:'二足歩行',attack:'大剣による連続斬撃',base:'tank',behavior:'barrage',hpMul:2.20,spdMul:0.90,atkMul:1.50,ivMul:0.90,moveKey:'walk',art:'assets/monsters/44-kubinashikishi.webp'},
  {id:45,name:'ゴーレム',tier:'中ボス',group:'精霊・鉱物',move:'二足歩行',attack:'重量級の打撃',base:'tank',behavior:'armor',hpMul:1.80,spdMul:0.60,atkMul:1.50,ivMul:1.20,moveKey:'walk',art:'assets/monsters/45-ganseki-kyohei.webp'},
  {id:46,name:'ホタル',tier:'一般',group:'精霊・鉱物',move:'浮遊',attack:'結晶弾',base:'normal',behavior:'barrage',ranged:true,hpMul:1.00,spdMul:0.80,atkMul:0.90,ivMul:0.90,moveKey:'float',art:'assets/monsters/46-kesshoujuu.webp'},
  {id:47,name:'ヒトダマ',tier:'上級',group:'精霊',move:'浮遊',attack:'火球・炎上',base:'fast',behavior:'homing',ranged:true,hpMul:0.90,spdMul:1.00,atkMul:1.00,ivMul:1.10,moveKey:'float',art:'assets/monsters/47-honogatamashii.webp'},
  {id:48,name:'カマイタチ',tier:'上級',group:'精霊',move:'浮遊',attack:'吸引・風刃',base:'normal',behavior:'wave',hpMul:0.90,spdMul:1.10,atkMul:0.90,ivMul:1.00,moveKey:'float',art:'assets/monsters/48-senpuma.webp'},
  {id:49,name:'ドッペルゲンガー',tier:'中ボス',group:'精霊',move:'浮遊',attack:'攻撃反射',base:'normal',behavior:'armor',hpMul:1.30,spdMul:0.80,atkMul:1.00,ivMul:1.10,moveKey:'float',art:'assets/monsters/49-kyomenma.webp'},
  {id:50,name:'ゲート',tier:'大ボス',group:'精霊',move:'瞬間移動',attack:'瞬間移動・モンスター召喚',base:'tank',behavior:'fan',hpMul:2.20,spdMul:0.50,atkMul:1.20,ivMul:1.30,moveKey:'teleport',art:'assets/monsters/50-kokuukumon.webp'},
  {id:51,name:'ワシ',tier:'一般',group:'鳥',move:'飛行',attack:'空中急降下・腐食の羽',base:'fast',behavior:'charge',hpMul:0.90,spdMul:1.10,atkMul:1.10,ivMul:1.00,moveKey:'fly',art:'assets/monsters/51-fushuushuu.webp'},
  {id:52,name:'ハゲワシ',tier:'一般',group:'鳥',move:'飛行',attack:'腐肉の吐き散らし',base:'normal',behavior:'fan',hpMul:1.00,spdMul:1.00,atkMul:1.00,ivMul:1.00,moveKey:'fly',art:'assets/monsters/52-hagetaka.webp'},
  {id:53,name:'フクロウ',tier:'一般',group:'鳥',move:'飛行',attack:'羽ばたきの鱗粉',base:'normal',behavior:'wave',hpMul:0.90,spdMul:0.90,atkMul:0.90,ivMul:1.00,moveKey:'fly',art:'assets/monsters/53-hankyou.webp'},
  {id:54,name:'カラス',tier:'一般',group:'鳥',move:'飛行',attack:'連続の啄み',base:'fast',behavior:'barrage',hpMul:0.80,spdMul:1.10,atkMul:0.90,ivMul:0.90,moveKey:'fly',art:'assets/monsters/54-dokuan.webp'},
];

// 雑魚の絵の割り当て（クエストごと）。id は上の MONSTERS の id。
// zako：雑魚（一般・速い型）の絵。そのクエストの雑魚はすべてこの1種類に統一し、ヴァンパイアサバイバーのように同じ絵が固まって出る。
// tank：硬い型の絵（クエストごとに1種類）。
// 中ボス・大型（大ボス／中ボス）は、ボス専用に取っておくため雑魚には割り当てない。
const MONSTER_QUESTS={
  // キャンペーン 第1章（陸路：橋・街道・学園前の坂・正門）
  'campaign-chapter-1':{zako:[8,19,21],tank:9},
  // キャンペーン 第2章（運河・水門・渡し場）
  'campaign-chapter-2':{zako:[27,28,30],tank:32},
  // キャンペーン 第3章（丘・風車）
  'campaign-chapter-3':{zako:[33,35,36],tank:25},
  // イベント「灯りの帰り道」
  'event':{zako:[23,24,38],tank:47},
  // 訓練施設（基礎迎撃演習）はやさしめ
  'training':{zako:[6,8,11],tank:9},
  // チャレンジ（月替わり）
  'challenge':{zako:[19,21,22],tank:37},
};

const monsterArtOf=id=>MONSTERS[id-1].art;
const monsterBehavior=id=>MONSTER_BEHAVIOR[MONSTERS[id-1]?.behavior]??null;
// 遠距離（弾を撃つ）敵。ボスは別に弾を撃つ。
const monsterIsRanged=id=>{const m=MONSTERS[id-1];return !!m&&(!!m.ranged||m.tier==='大ボス'||m.tier==='中ボス');};

// 敵1体ごとに出すモンスター（1..50、0は「絵なし」）。
// 場面（章・イベント・訓練・チャレンジ）の割り振りから、敵の型に合うものを選ぶ。
// 乱数は使わず、出現位置（x）から決めるので、協力プレイでも同じ絵になる。
const monsterImages=new Map();
function monsterSprite(id){
  const m=MONSTERS[id-1];
  if(!m)return null;
  let img=monsterImages.get(id);
  if(!img){img=new Image();img.src=m.art;monsterImages.set(id,img);}
  return img.complete&&img.naturalWidth>0?img:null;
}
// 大型（中ボス・大ボス）は雑魚に使わない。
const isBigMonster=id=>{const t=MONSTERS[id-1]?.tier;return t==='中ボス'||t==='大ボス';};
// 敵1体の絵。クエストの雑魚の絵に統一する（硬い型だけ tank の絵）。
// 跳躍する敵（ウサギ・カエル）は数を少なめにする：選ばれても、この割合だけ残し、残りは他の雑魚にする
const HOP_SPAWN_KEEP=.4;
function pickMonster(R,type){
  const key=R.challenge?'challenge':R.stage?.event?'event':R.stage?.training?'training':'campaign-'+(campaignChapter(R.stage)?.id??'chapter-1');
  const q=MONSTER_QUESTS[key]??{};
  // 雑魚は候補から1種類を選ぶ（候補が複数あるメインクエストは、1回の戦闘で3種類ほど出る）
  // フェーズが進むほど種類が増える：1フェーズ目は候補の1種類、2フェーズ目は2種類、3フェーズ目以降は全部
  const pool=[].concat(type==='tank'?(q.tank??q.zako):q.zako).filter(id=>id&&!isBigMonster(id)).slice(0,Math.max(1,R.phase??1));
  let id=pool.length?pool[Math.floor(rnd()*pool.length)]:0;
  if(id&&MONSTERS[id-1]?.moveKey==='hop'&&rnd()>HOP_SPAWN_KEEP){
    const rest=pool.filter(x=>MONSTERS[x-1]?.moveKey!=='hop');
    if(rest.length)id=rest[Math.floor(rnd()*rest.length)];
  }
  return id;
}
