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
const studentGrowth=n=>1+(studentLevelOf(n)-1)*.01;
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
function readStamina(raw,now=Date.now()){
  return {amount:Number.isSafeInteger(raw?.amount)?Math.max(0,Math.min(STAMINA_CAP,raw.amount)):STAMINA_MAX,
    stamp:Number.isSafeInteger(raw?.stamp)&&raw.stamp>=0?raw.stamp:now};
}
let studentLevels=Object.create(null),studentXP=Object.create(null),trainingStamina=readStamina();
// 100まではふつうの速さ（8分に1個）。100を超えた分は半分の速さ（16分に1個）で、上限500まで溜まる。
function staminaStatus(now=Date.now(),source=trainingStamina){
  let {amount,stamp}=source;
  if(amount<STAMINA_MAX){
    const fast=Math.min(STAMINA_MAX-amount,Math.max(0,Math.floor((now-stamp)/STAMINA_INTERVAL)));
    amount+=fast;stamp+=fast*STAMINA_INTERVAL;
  }
  if(amount>=STAMINA_MAX&&amount<STAMINA_CAP){
    const slow=Math.min(STAMINA_CAP-amount,Math.max(0,Math.floor((now-stamp)/STAMINA_OVER_INTERVAL)));
    amount+=slow;stamp+=slow*STAMINA_OVER_INTERVAL;
  }
  const full=amount>=STAMINA_CAP;
  if(full)stamp=Math.max(stamp,now);
  const interval=amount<STAMINA_MAX?STAMINA_INTERVAL:STAMINA_OVER_INTERVAL;
  return {amount,stamp,nextIn:full?0:Math.max(0,stamp+interval-now)};
}
function spendSortieStamina(stage){
  const cost=sortieCost(stage);
  if(!cost)return true;
  const current=staminaStatus();
  if(current.amount<cost)return false;
  trainingStamina={amount:current.amount-cost,stamp:current.stamp};save();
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
