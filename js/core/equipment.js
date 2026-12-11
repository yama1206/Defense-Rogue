// ---- 装備（原神の聖遺物式）----
// 5部位（校章・髪飾り・腕時計・懐中時計・指輪）。各装備はメイン効果1つとサブ効果1つを持つ。
// 強化するとメインとサブの数値が上がる。キャラごとに付け替えできる。
// 装備の入手方法は後から追加する（訓練施設の依頼）。

const GEAR_SLOTS=[
  {key:'chest',label:'校章（胸）',main:'hp'},
  {key:'head',label:'髪飾り（頭）',main:'atk'},
  {key:'wrist',label:'腕時計（手首）',main:'rate'},
  {key:'pocket',label:'懐中時計（ポケット）',main:'reload'},
  {key:'finger',label:'指輪（指）',main:'range'},
];
// base＝メインの基本値、sub＝サブの基本値（いずれも割合）
const GEAR_STATS={
  hp:{label:'HP',base:0.12,sub:0.04},
  atk:{label:'攻撃力',base:0.12,sub:0.04},
  rate:{label:'攻撃速度',base:0.10,sub:0.03},
  range:{label:'射程',base:0.10,sub:0.03},
  speed:{label:'移動速度',base:0.10,sub:0.03},
  reload:{label:'装填速度',base:0.10,sub:0.03},
};
const GEAR_MAX_LEVEL=4;
const GEAR_LEVEL_STEP=0.25;          // 強化1回ごとに数値が 25% ずつ上がる
const GEAR_ENHANCE_COST=lv=>100*(lv+1);

let gearBag=[];                       // 所持装備 [{id,slot,main,level,sub:{stat,roll}}]
let gearEquips=Object.create(null);   // キャラID → {部位キー: 装備ID}
let gearSeq=1;

const gearSlotOf=key=>GEAR_SLOTS.find(s=>s.key===key);
const gearById=id=>gearBag.find(g=>g.id===id);

// 装備1つの効果（メインとサブ）を {効果キー: 割合} で返す
function gearEffects(g){
  const m=1+GEAR_LEVEL_STEP*g.level, out={};
  out[g.main]=GEAR_STATS[g.main].base*m;
  out[g.sub.stat]=(out[g.sub.stat]||0)+GEAR_STATS[g.sub.stat].sub*g.sub.roll*m;
  return out;
}

// キャラの効果倍率。装備していなければ1。
// 協力プレイで他の人のキャラは、まだ同期していないので1（手順5で対応）。
function equipMul(charId,key,owner=0){
  if(!key||owner!==(run?.online?mySlot():0))return 1;
  const row=gearEquips[charId];
  if(!row)return 1;
  let sum=0;
  for(const id of Object.values(row)){
    const g=gearById(id);
    if(g)sum+=gearEffects(g)[key]||0;
  }
  // 装填は時間が短くなるほど良いので、割り算にする
  return key==='reload'?1/(1+sum):1+sum;
}

// ランダムな装備を1つ作って所持に加える（入手の仕組みは手順3で使う）
function makeGear(slotKey){
  const slot=gearSlotOf(slotKey);
  if(!slot)return null;
  const subs=Object.keys(GEAR_STATS).filter(k=>k!==slot.main);
  const stat=subs[Math.floor(Math.random()*subs.length)];
  const gear={id:gearSeq++,slot:slot.key,main:slot.main,level:0,sub:{stat,roll:0.8+Math.random()*0.4}};
  gearBag.push(gear);
  return gear;
}

function describeGear(g){
  const fx=gearEffects(g);
  const main=`${GEAR_STATS[g.main].label}+${(fx[g.main]*100).toFixed(1)}%`;
  const sub=`${GEAR_STATS[g.sub.stat].label}+${(GEAR_STATS[g.sub.stat].sub*g.sub.roll*(1+GEAR_LEVEL_STEP*g.level)*100).toFixed(1)}%`;
  return `${main}／${sub}（+${g.level}）`;
}

// キャラの部位に装備を付ける。同じ部位の今の装備は所持に残る。
// 同じ装備が別のキャラについていたら、そちらからは外す。
function equipGear(charId,gearId){
  const g=gearById(gearId);
  if(!g)return false;
  for(const row of Object.values(gearEquips))
    for(const k of Object.keys(row))
      if(row[k]===gearId)delete row[k];
  const row=gearEquips[charId]??={};
  row[g.slot]=gearId;
  save();
  return true;
}

function unequipGear(charId,slotKey){
  const row=gearEquips[charId];
  if(row)delete row[slotKey];
  save();
}

// 強化。コインを使い、最大レベルまで上げられる。
function enhanceGear(gearId){
  const g=gearById(gearId);
  if(!g)return 'none';
  if(g.level>=GEAR_MAX_LEVEL)return 'max';
  const cost=GEAR_ENHANCE_COST(g.level);
  if(coins<cost)return 'coins';
  coins-=cost;
  g.level++;
  save();
  return 'ok';
}

// 保存データの読み込み（壊れた項目は捨てる）
function readGears(raw){
  const out=[];
  if(!Array.isArray(raw))return out;
  for(const g of raw){
    const slot=gearSlotOf(g?.slot), stat=g?.sub?.stat;
    if(!slot||g.main!==slot.main||!GEAR_STATS[stat]||stat===g.main)continue;
    if(!Number.isSafeInteger(g.id)||g.id<1||out.some(x=>x.id===g.id))continue;
    out.push({
      id:g.id,slot:slot.key,main:slot.main,
      level:Number.isSafeInteger(g.level)?Math.max(0,Math.min(GEAR_MAX_LEVEL,g.level)):0,
      sub:{stat,roll:Math.max(0.8,Math.min(1.2,Number(g.sub.roll)||1))},
    });
  }
  return out;
}
function readGearEquips(raw,ownedIds,bag){
  const out=Object.create(null), used=new Set();
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const charId of ownedIds){
    const row=raw[charId];
    if(!row||typeof row!=='object')continue;
    const cur={};
    for(const slot of GEAR_SLOTS){
      const id=row[slot.key];
      const g=bag.find(x=>x.id===id&&x.slot===slot.key);
      if(g&&!used.has(id)){cur[slot.key]=id;used.add(id);}
    }
    if(Object.keys(cur).length)out[charId]=cur;
  }
  return out;
}

// ---- 画面（教室の「限界突破」の中）----
function renderGear(){
  const sel=$('gearChar');
  if(!sel)return;
  const prev=sel.value;
  sel.replaceChildren(...owned.map(id=>{
    const o=document.createElement('option');o.value=id;o.textContent=displayName(charOf(id));return o;
  }));
  sel.value=owned.includes(prev)?prev:owned[0];
  const charId=sel.value, row=gearEquips[charId]??{};

  $('gearSlots').replaceChildren(...GEAR_SLOTS.map(slot=>{
    const div=document.createElement('div');div.className='gear-row';
    const g=gearById(row[slot.key]);
    const label=document.createElement('span');
    label.textContent=`${slot.label}：${g?describeGear(g):'なし'}`;
    div.append(label);
    if(g){
      const b=document.createElement('button');
      b.className='chip';b.type='button';b.textContent='外す';
      b.onclick=()=>{unequipGear(charId,slot.key);renderGear();};
      div.append(b);
    }
    return div;
  }));

  const bag=[...gearBag].sort((a,b)=>GEAR_SLOTS.findIndex(s=>s.key===a.slot)-GEAR_SLOTS.findIndex(s=>s.key===b.slot)||a.id-b.id);
  $('gearBag').replaceChildren(...(bag.length?bag.map(g=>{
    const div=document.createElement('div');div.className='gear-row';
    const where=Object.entries(gearEquips).find(([,r])=>Object.values(r).includes(g.id));
    const label=document.createElement('span');
    label.textContent=`${gearSlotOf(g.slot).label}：${describeGear(g)}`+(where?`［${displayName(charOf(where[0]))}に装備中］`:'');
    const equip=document.createElement('button');
    equip.className='chip';equip.type='button';equip.textContent='このキャラに付ける';
    equip.onclick=()=>{equipGear(charId,g.id);renderGear();$('gearResult').textContent='';};
    const up=document.createElement('button');
    up.className='chip';up.type='button';
    up.textContent=g.level>=GEAR_MAX_LEVEL?'強化済み':`強化 ${GEAR_ENHANCE_COST(g.level)}コイン`;
    up.onclick=()=>{
      const r=enhanceGear(g.id);
      $('gearResult').textContent={ok:'強化しました。',max:'これ以上は強化できません。',coins:'コインが足りません。'}[r]??'';
      renderGear();renderMenu();
    };
    div.append(label,equip,up);
    return div;
  }):[Object.assign(document.createElement('p'),{className:'note',textContent:'装備はまだありません。'})]));
}
$('gearChar').onchange=renderGear;
