// ---- 保存 ----
// 初期所持：武器種ごとのR（計4体）。残りはガチャで入手
// name は旧セーブ・協力通信との互換用キー。表示名だけ元の学園少女に合わせる。
const STARTER=['レイン','ミナ','ヨル','エマ'];
function validPromotion(name,list=STARTER){return STARTER.includes(name)&&list.includes(name)?name:null;}
function growthRarity(c,promoted=false){return promoted&&validPromotion(c.name)?'SSR':c.rar;}
const unitRarity=growthRarity;
function limitedStatScale(c){return c.limited?LIMITED_STAT_BONUS:1;}
const displayName=c=>SCHOOL_SKINS[c.skin]?.label||c.name;
const edition=c=>c.limited?'限定':'';
const fullDisplayName=c=>edition(c)?displayName(c)+'（'+edition(c)+'）':displayName(c);
const LIMIT_MAX=4,LIMIT_PIECE_MAX=999999;
function validLimit(n,max=LIMIT_MAX){return Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;}
function loadLimitMap(src,ids,max=LIMIT_MAX){
  const result=Object.create(null);
  if(!src||typeof src!=='object'||Array.isArray(src))return result;
  for(const id of ids){
    const val=Object.hasOwn(src,id)?validLimit(src[id],max):0;
    if(val>0)result[id]=val;
  }
  return result;
}
// 4凸で上のレア度の0凸倍率に到達。HPは武器種を基準に、キャラ固有の差も少し残す。
function rarityStat(c,level,key,promoted=false){
  const rar=growthRarity(c,promoted),current=RARITY_STATS[rar][key],cap=(RARITY_STATS[RARITY_UP[rar]]??SSR_LIMIT_STATS)[key];
  const rank=validLimit(level);
  return rank===LIMIT_MAX?cap:current+(cap-current)*rank/LIMIT_MAX;
}
const STUDENT_LEVEL_MAX=30,STAMINA_MAX=100,STAMINA_OVER_ADD=400,STAMINA_CAP=STAMINA_MAX+STAMINA_OVER_ADD,STAMINA_INTERVAL=8*60*1000,STAMINA_OVER_INTERVAL=16*60*1000;
const studentLevelOf=n=>Number.isSafeInteger(n)&&n>=1?Math.min(STUDENT_LEVEL_MAX,n):1;
// 育成レベルが1上がるごとに、キャラの初期値（HP・攻撃力・防御力）の5%ずつ上がる
const STUDENT_GROWTH_PER_LEVEL=.05;
const studentGrowth=n=>1+(studentLevelOf(n)-1)*STUDENT_GROWTH_PER_LEVEL;
// 防御力の初期値：武器の種類とレアリティで決まり、キャラごとに違う
const DEF_BY_WEAPON={AR:5,SR:3,MAGIC:4,ZONE:5,SUMMON:8,BLADE:9,SG:6,DAGGER:4};
const DEF_BY_RARITY={R:0,SR:3,SSR:6};
const defBaseOf=c=>(DEF_BY_WEAPON[c.wpn]??5)+(DEF_BY_RARITY[c.rar]??0);
// 防御力：育成レベルで伸びる。受けるダメージは「防御 ÷（防御＋100）」ぶん減る
const defenseOf=(c,trained=1)=>Math.round(defBaseOf(c)*studentGrowth(trained)*10)/10;
const levelXP=lv=>32+(lv-1)*6;
const CAMPAIGN_GROWTH={cost:3,win:18,loss:6},DRILL_GROWTH={cost:7,win:48,loss:16};
const sortieGrowth=stage=>!stage?null:stage.event?EVENT_GROWTH:stage.training?DRILL_GROWTH:CAMPAIGN_GROWTH;
const sortieCost=stage=>sortieGrowth(stage)?.cost??0;
function loadStudentLevels(raw,ids){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const id of ids){const lv=studentLevelOf(Object.hasOwn(raw,id)?raw[id]:1);if(lv>1)out[id]=lv;}
  return out;
}
// スタミナは2つに分けて持つ。通常（上限100・8分に1個）と追加（上限400・16分に1個）。
// 追加は通常が上限に達しているときだけ溜まる。使うときは通常から先に減らす。
// 保存の形: {amount:通常, extra:追加, stamp}（旧形式 amount=合計 も読める）
function readStamina(raw,now=Date.now()){
  const stamp=Number.isSafeInteger(raw?.stamp)&&raw.stamp>=0?raw.stamp:now;
  if(!Number.isSafeInteger(raw?.amount))return {amount:STAMINA_MAX,extra:0,stamp};
  if(Number.isSafeInteger(raw.extra))return {amount:Math.max(0,Math.min(STAMINA_MAX,raw.amount)),extra:Math.max(0,Math.min(STAMINA_OVER_ADD,raw.extra)),stamp};
  const total=Math.max(0,Math.min(STAMINA_CAP,raw.amount));
  return {amount:Math.min(STAMINA_MAX,total),extra:Math.max(0,Math.min(STAMINA_OVER_ADD,total-STAMINA_MAX)),stamp};
}
let studentLevels=Object.create(null),studentXP=Object.create(null),trainingStamina=readStamina();
function staminaStatus(now=Date.now(),source=trainingStamina){
  let normal=source.amount,extra=source.extra??0,stamp=source.stamp;
  // 旧形式（amount が合計）の値が来たときは、100を超えた分を追加として扱う
  if(source.extra===undefined&&normal>STAMINA_MAX){extra=Math.min(STAMINA_OVER_ADD,normal-STAMINA_MAX);normal=STAMINA_MAX;}
  if(normal<STAMINA_MAX){
    const fast=Math.min(STAMINA_MAX-normal,Math.max(0,Math.floor((now-stamp)/STAMINA_INTERVAL)));
    normal+=fast;stamp+=fast*STAMINA_INTERVAL;
  }
  if(normal>=STAMINA_MAX&&extra<STAMINA_OVER_ADD){
    const slow=Math.min(STAMINA_OVER_ADD-extra,Math.max(0,Math.floor((now-stamp)/STAMINA_OVER_INTERVAL)));
    extra+=slow;stamp+=slow*STAMINA_OVER_INTERVAL;
  }
  const full=normal>=STAMINA_MAX&&extra>=STAMINA_OVER_ADD;
  if(full)stamp=Math.max(stamp,now);
  const interval=normal<STAMINA_MAX?STAMINA_INTERVAL:STAMINA_OVER_INTERVAL;
  return {normal,extra,amount:normal+extra,stamp,nextIn:full?0:Math.max(0,stamp+interval-now)};
}
// 使う・戻すときの新しい値。使うときは通常から先に減らし、戻すときも通常から先に戻す。
function staminaAfterSpend(current,cost){
  const useN=Math.min(cost,current.normal);
  return {amount:current.normal-useN,extra:current.extra-(cost-useN),stamp:current.stamp};
}
function staminaAfterRefund(current,cost){
  const addN=Math.min(cost,STAMINA_MAX-current.normal);
  return {amount:current.normal+addN,extra:Math.min(STAMINA_OVER_ADD,current.extra+(cost-addN)),stamp:current.stamp};
}
function staminaLabel(s=staminaStatus()){
  return `スタミナ 通常 ${s.normal}/${STAMINA_MAX}｜追加 ${s.extra}/${STAMINA_OVER_ADD}`;
}
function spendSortieStamina(stage){
  const cost=sortieCost(stage);
  if(!cost)return true;
  const current=staminaStatus();
  if(current.amount<cost)return false;
  trainingStamina=staminaAfterSpend(current,cost);save();
  return true;
}
function addStudentXP(id,gain){
  const before=studentLevelOf(studentLevels[id]);
  let level=before,xp=(studentXP[id]||0)+gain;
  while(level<STUDENT_LEVEL_MAX&&xp>=levelXP(level)){xp-=levelXP(level);level++;}
  if(level>1)studentLevels[id]=level;
  studentXP[id]=level===STUDENT_LEVEL_MAX?0:xp;
  return {id,gain:before<STUDENT_LEVEL_MAX?gain:0,before,level};
}
function creditSortie(R){
  const rule=sortieGrowth(R.stage);
  if(!rule||R.growthReward)return;
  const slot=R.online?mySlot():0;
  const participants=[...new Set(R.allies.filter(a=>a.owner===slot&&owned.includes(a.c.name)).map(a=>a.c.name))];
  R.growthReward=participants.map(id=>addStudentXP(id,R.won?rule.win:rule.loss));
  save();
}
function limitHP(c,level=0,promoted=false,trained=1){
  const reference=WEAPON_HP[c.wpn];
  const baseline=reference+(c.hp*2-reference)*HP_CHARACTER_WEIGHT;
  return Math.round(baseline*rarityStat(c,level,'hp',promoted)*limitedStatScale(c)*studentGrowth(trained)*10)/10;
}
function baseAttack(c,level=0,promoted=false,trained=1){return weaponOf(c).dmg*rarityStat(c,level,'atk',promoted)*limitedStatScale(c)*studentGrowth(trained);}
const shownAttack=(c,level,promoted,trained)=>Number(baseAttack(c,level,promoted,trained).toFixed(2));
