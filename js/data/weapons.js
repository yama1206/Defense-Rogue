// ---- 武器種（AIの行動パターンもここで決まる）----
const WEAPONS={
  AR:{name:'アサルトライフル',short:'AR',dmg:12,rate:2.2,range:230,speed:170,color:'#ffb86b',
      ai:'援護：足止めされている敵を優先し、隊の中央に留まる'},
  MAGIC:{name:'爆発魔法',short:'爆発',dmg:14,rate:0.31,range:420,speed:180,color:'#c9a6ff',ai:'爆発魔法：近くの敵をまとめて狙い、着弾点の周りに爆発ダメージ'},
  // 範囲魔法：狙った位置に一定時間、ダメージを与え続ける陣を張る
  ZONE:{name:'範囲魔法',short:'範囲',dmg:6,rate:0.5,range:380,speed:0,color:'#c9b6f2',ai:'範囲魔法：敵が集まる場所に陣を張り、一定時間ダメージを与え続ける'},
  // 召喚魔法：小さなゴーレムを呼び出し、一定時間、敵と戦わせる
  SUMMON:{name:'召喚魔法',short:'召喚',dmg:18,rate:0.4,range:360,speed:0,color:'#e8c27a',ai:'召喚魔法：敵の近くにゴーレムを呼び出し、自ら敵へ向かわせる'},
  BLADE:{name:'訓練刀',short:'近接',dmg:16,rate:1.0,range:60,speed:320,color:'#f8d78a',ai:'接近：近くの敵に寄り、前方をまとめて斬る'},
  SR:{name:'スナイパーライフル',short:'SR',dmg:44,rate:0.45,range:340,speed:115,color:'#e88cff',
      ai:'狙撃：最も硬い敵を優先し、敵から遠い画面端へ下がる'}
};
// レアリティ補正（初期能力）
const RARITY_STATS={
  R:{atk:1,hp:1},SR:{atk:1.15,hp:1.10},SSR:{atk:1.30,hp:1.20}
};
const RARITY_UP={R:'SR',SR:'SSR'};
const SSR_LIMIT_STATS={atk:1.45,hp:1.30};
const LIMITED_STAT_BONUS=1.12;
// 武器ごとのHP基準（キャラのHPに使う）。範囲魔法・召喚魔法は、元のSMG・HGと同じ値にして釣り合いを保つ。
const WEAPON_HP={MAGIC:40,ZONE:32,SUMMON:40,AR:40,SR:36,BLADE:58};
const HP_CHARACTER_WEIGHT=.25;

const ELEMENTS={
  fire:{label:'火',color:'#ffa087',shot:'#ff6b64',fill:'#a83a39',beats:'wood'},
  water:{label:'水',color:'#9ee3ff',shot:'#65c8ff',fill:'#2e619c',beats:'fire'},
  wood:{label:'木',color:'#b7ee9a',shot:'#8ce47c',fill:'#427538',beats:'water'}
};
const ELEMENT_KEYS=['fire','water','wood'];
const STUDENT_ELEMENTS={braid:'water',
  shizuku:'water',hinata:'fire',kanade:'wood',luna:'water',
  komugi:'wood',aoi:'water',yukari:'wood',midori:'wood',koharu:'water',
  mahiru:'fire',iroha:'fire',yume:'water',tsubasa:'fire',sayaka:'wood',tsumugi:'fire',rei:'water'
};
function validElement(id){return typeof id==='string'&&Object.hasOwn(ELEMENTS,id);}
function elementMultiplier(attack,defence){
  if(!validElement(attack)||!validElement(defence)||attack===defence)return 1;
  return ELEMENTS[attack].beats===defence?1.25:.8;
}
function elementLabel(c){return ELEMENTS[c.element]?.label||'無';}
function shotColor(element,fallback){return validElement(element)?ELEMENTS[element].shot:fallback;}
// 敵の絵：50種のモンスター（assets/monsters）から割り当てる。
const ENEMY_ART={normal:monsterArtOf(7),fast:monsterArtOf(4),tank:monsterArtOf(2),
  rockTortoise:monsterArtOf(13),streamLizard:monsterArtOf(20),shellGuard:monsterArtOf(25),
  gliderMoth:monsterArtOf(24),canalCatfish:monsterArtOf(31),stormOwl:monsterArtOf(41),redHound:'assets/bosses/red-hound.webp'};
const EVENT_ENEMY_ART={'ember-shell':monsterArtOf(9),'paper-kite':monsterArtOf(23),'ember-lantern':monsterArtOf(47),
  'bell-shell':monsterArtOf(26),'folded-wyvern':monsterArtOf(16),'ember-beacon':monsterArtOf(40)};
const enemyArtCache=new Map();
function enemySprite(type){
  const src=EVENT_ENEMY_ART[type]??ENEMY_ART[type];
  if(typeof src!=='string')return null;
  if(!enemyArtCache.has(type)){
    const img=new Image();img.decoding='async';img.src=src;enemyArtCache.set(type,img);
  }
  const img=enemyArtCache.get(type);
  return img.complete&&img.naturalWidth>0&&img.naturalHeight>0?img:null;
}

function hitMultiplierText(mult){return mult>1?' 有利':mult<1?' 不利':'';}

// 固有武器・アクティブ・パッシブの調整表（元の4人はセーブ上の名前を保持）。
const CHARS=[
 ['レイン','R','SUMMON',20,'shizuku','迅射','boost',5,1.48,'安定照準','range',1.15,'5秒間、連射速度アップ'],
 ['ミナ','R','ZONE',16,'hinata','緊急補給','quickHeal',1,6,'走り込み','speed',1.18,'すぐにHPを6回復'],
 ['ヨル','R','AR',20,'kanade','前線防護','guard',6,0.45,'強化装甲','guard',0.87,'6秒間、受けるダメージを軽減'],
 ['エマ','R','SR',18,'luna','一直線','pierce',1,31,'長距離射撃','range',1.19,'狙った方向に貫通する強弾'],
 ['栗原こむぎ','SR','AR',23,'komugi','補修キット','repair',1,24,'大口径','dmg',1.12,'最も近い壁を修復。壊れた壁も復活'],
 ['紺野アオイ','SR','SR',17,'aoi','狙撃印','mark',95,7,'精密射撃','dmg',1.10,'狙った敵1体を7秒間、味方から受けるダメージ増加'],
 ['藤宮ゆかり','SR','ZONE',19,'yukari','花霞','burst',70,26,'速射の工夫','rate',1.2,'狙った地点の周囲にダメージ'],
 ['若葉みどり','SSR','AR',24,'midori','緑の補修','repairAll',3,16,'守備訓練','guard',0.82,'既設の壁すべてを少しずつ修復'],
 ['雪村こはる','SSR','ZONE',20,'koharu','雪結び','slow',112,5,'補給上手','range',1.15,'狙った地点の周囲にいる敵を5秒減速'],
 ['春野まひる','SR','SUMMON',22,'mahiru','春風の手当','heal',165,16,'すばやい移動','speed',1.18,'広い範囲の生存中の味方を回復'],
 ['灰原いろは','SSR','SR',19,'iroha','灰色の閃光','pierceWide',1,52,'集中','dmg',1.10,'当たり判定の広い高威力の貫通弾'],
 ['桃瀬ゆめ','SSR','SUMMON',23,'yume','夢色の結界','barrier',7,32,'夢の装填','rate',1.20,'前方に敵弾を止める耐久32のバリアを7秒展開'],
 ['稲葉つむぎ','R','BLADE',27,'tsumugi','踏み込み斬り','bladeStep',82,18,'前衛の構え','guard',0.90,'敵に踏み込んで一閃。3秒間、自分の被ダメージ30％軽減'],
 ['月城れい','SSR','BLADE',29,'rei','月影の一閃','bladeMoon',126,44,'研ぎ澄ます刃','dmg',1.10,'前方の広い範囲を斬り、命中した敵が5秒間受けるダメージを30％増やす'],
 ['風間さやか','SR','BLADE',28,'sayaka','木の葉返し','bladeRing',90,34,'受け流し','guard',0.80,'周囲の敵を一閃し、自分の周りの敵弾を打ち消す'],
 ['橘つばさ','SSR','AR',24,'tsubasa','護衛号令','nearGuard',5,.60,'護衛の歩幅','speed',1.10,'5秒間、自分と周囲155pxの味方の被ダメージ40％軽減',true],
 ['雪城ふぶき','SSR','MAGIC',20,'braid','氷結界','slow',112,5,'凍てつく視線','range',1.15,'狙った地点の周囲にいる敵を5秒減速。射程がやや伸びる',true]
].map(([name,rar,wpn,hp,skin,skill,kind,p1,p2,passive,stat,mul,desc,limited=false])=>({
  name,rar,wpn,hp,skin,limited,element:STUDENT_ELEMENTS[skin],active:{name:skill,kind,p1,p2,desc},
  passive:{name:passive,stat,mul}
}));
const BLADE_STUDENT='風間さやか';
const charOf=n=>CHARS.find(x=>x.name===n);
const weaponOf=c=>WEAPONS[c.wpn];

// yama1206/mobmagire の学園少女ガチャ。通常ポーズの透過PNGを同梱し、ソロ用の外部読み込みは不要。
const SCHOOL_SKINS={"braid":{"label":"雪城ふぶき","src":"assets/images/school-skins/braid-src.webp"},"shizuku":{"label":"水瀬しずく","src":"assets/images/school-skins/shizuku-src.webp"},"luna":{"label":"白銀ルナ","src":"assets/images/school-skins/luna-src.webp"},"hinata":{"label":"朝日ひなた","src":"assets/images/school-skins/hinata-src.webp"},"yukari":{"label":"藤宮ゆかり","src":"assets/images/school-skins/yukari-src.webp"},"kanade":{"label":"黒瀬カナデ","src":"assets/images/school-skins/kanade-src.webp"},"komugi":{"label":"栗原こむぎ","src":"assets/images/school-skins/komugi-src.webp"},"aoi":{"label":"紺野アオイ","src":"assets/images/school-skins/aoi-src.webp"},"midori":{"label":"若葉みどり","src":"assets/images/school-skins/midori-src.webp"},"yume":{"label":"桃瀬ゆめ","src":"assets/images/school-skins/yume-src.webp"},"koharu":{"label":"雪村こはる","src":"assets/images/school-skins/koharu-src.webp"},"mahiru":{"label":"春野まひる","src":"assets/images/school-skins/mahiru-src.webp"},"iroha":{"label":"灰原いろは","src":"assets/images/school-skins/iroha-src.webp"}};
SCHOOL_SKINS.tsubasa={"label": "橘つばさ", "src": "assets/images/school-skins-tsubasa/src.webp"};
const MELEE_ART={
  sayaka:{label:BLADE_STUDENT,src:'assets/images/melee-art/sayaka-src.webp',portrait:'assets/images/melee-art/sayaka-portrait.webp'},
  tsumugi:{label:'稲葉つむぎ',src:'assets/images/melee-art/tsumugi-src.webp',portrait:'assets/images/melee-art/tsumugi-portrait.webp'},
  rei:{label:'月城れい',src:'assets/images/melee-art/rei-src.webp',portrait:'assets/images/melee-art/rei-portrait.webp'}
};
Object.assign(SCHOOL_SKINS,MELEE_ART);
const skinCache=new Map();
const STAT_LABEL={range:'射程',speed:'移動速度',guard:'被ダメージ',rate:'連射速度',dmg:'攻撃力'};
function passiveText(c){
  const p=c.passive,percent=Math.round((p.mul-1)*100);
  return '「'+p.name+'」'+STAT_LABEL[p.stat]+(percent>0?'+':'')+percent+'%（キャラ固有カード）';
}
function validSkin(id){return typeof id==='string'&&Object.hasOwn(SCHOOL_SKINS,id);}
function skinOf(c){return c.skin;}
function loadSkin(id){
  if(!validSkin(id))return null;
  if(!skinCache.has(id)){
    const img=new Image();img.decoding='async';img.src=SCHOOL_SKINS[id].src;skinCache.set(id,img);
  }
  return skinCache.get(id);
}
function skinThumb(id){
  const img=document.createElement('img');
  img.alt=SCHOOL_SKINS[id].label;img.decoding='async';img.src=SCHOOL_SKINS[id].src;
  return img;
}

