// ---- 装備（原神の聖遺物式）----
// 5部位（校章・髪飾り・腕時計・懐中時計・指輪）。各装備はメイン効果1つとサブ効果1つを持つ。
// 強化するとメインとサブの数値が上がる。キャラごとに付け替えできる。
// 装備の入手は訓練施設の依頼（装備依頼）。

const GEAR_SLOTS=[
  {key:'chest',label:'校章（胸）',main:'hp'},
  {key:'head',label:'髪飾り（頭）',main:'atk'},
  {key:'wrist',label:'腕時計（手首）',main:'rate'},
  {key:'pocket',label:'懐中時計（ポケット）',main:'speed'},
  {key:'finger',label:'指輪（指）',main:'range'},
];
// base＝メインの基本値、sub＝サブの基本値（いずれも割合）
const GEAR_STATS={
  hp:{label:'HP',base:0.12,sub:0.04},
  atk:{label:'攻撃力',base:0.12,sub:0.04},
  rate:{label:'攻撃速度',base:0.10,sub:0.03},
  range:{label:'射程',base:0.10,sub:0.03},
  speed:{label:'移動速度',base:0.10,sub:0.03},
};
const GEAR_MAX_LEVEL=4;
// 装備の品質（並・上・特）。章をクリアすると上位の品質が依頼で出るようになる。
const GEAR_GRADES=[
  {label:'並',mul:1,minChapter:0},
  {label:'上',mul:1.25,minChapter:1},
  {label:'特',mul:1.5,minChapter:2},
];
const GEAR_LEVEL_STEP=0.25;          // 強化1回ごとに数値が 25% ずつ上がる
const GEAR_ENHANCE_COST=lv=>100*(lv+1);

let gearBag=[];                       // 所持装備 [{id,slot,main,level,sub:{stat,roll}}]
let gearEquips=Object.create(null);   // キャラID → {部位キー: 装備ID}
let gearSeq=1;

const gearSlotOf=key=>GEAR_SLOTS.find(s=>s.key===key);
const gearById=id=>gearBag.find(g=>g.id===id);

// 装備1つの効果（メインとサブ）を {効果キー: 割合} で返す
function gearEffects(g){
  const m=(1+GEAR_LEVEL_STEP*g.level)*(GEAR_GRADES[g.grade??0]?.mul??1), out={};
  out[g.main]=GEAR_STATS[g.main].base*m;
  out[g.sub.stat]=(out[g.sub.stat]||0)+GEAR_STATS[g.sub.stat].sub*g.sub.roll*m;
  return out;
}

// キャラの効果倍率。装備していなければ1。
// 自分のキャラは手元の装備を使う。協力プレイで他の人のキャラは、ホストが参加時に受け取った
// 装備（remote[slot]＝{charId,bag,row}）を使う。
function equipMul(charId,key,owner=0,remote=run?.remoteGear){
  if(!key)return 1;
  const me=run?.online?mySlot():0;
  let bag=gearBag,row=gearEquips[charId];
  if(owner!==me){
    const r=remote?.[owner];
    if(!r||r.charId!==charId)return 1;
    bag=r.bag;row=r.row;
  }
  if(!row)return 1;
  let sum=0;
  for(const id of Object.values(row)){
    const g=bag.find(x=>x.id===id);
    if(g)sum+=gearEffects(g)[key]||0;
  }
  return 1+sum;
}

// ランダムな装備を1つ作って所持に加える（入手の仕組みは手順3で使う）
function makeGear(slotKey,grade=0){
  const slot=gearSlotOf(slotKey);
  if(!slot)return null;
  const subs=Object.keys(GEAR_STATS).filter(k=>k!==slot.main);
  const stat=subs[Math.floor(Math.random()*subs.length)];
  const gear={id:gearSeq++,slot:slot.key,main:slot.main,level:0,grade,sub:{stat,roll:0.8+Math.random()*0.4}};
  gearBag.push(gear);
  return gear;
}

function describeGear(g){
  const fx=gearEffects(g);
  const main=`${GEAR_STATS[g.main].label}+${(fx[g.main]*100).toFixed(1)}%`;
  const sub=`${GEAR_STATS[g.sub.stat].label}+${(fx[g.sub.stat]*100).toFixed(1)}%`;
  return `［${GEAR_GRADES[g.grade??0]?.label??'並'}］${main}／${sub}（+${g.level}）`;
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

// 協力プレイの参加時に送る装備（そのキャラに付いている装備だけ）
function loadoutGear(team){
  const id=team[0];
  const row=id?gearEquips[id]??{}:{};
  return {bag:gearBag.filter(g=>Object.values(row).includes(g.id)),row};
}
// ホストが受け取った参加者の装備を検査する（壊れた項目は捨てる）
function readCoopGear(raw,team){
  const id=team[0];
  if(!id)return null;
  const bag=readGears(raw?.bag);
  const row=readGearEquips({[id]:raw?.row},[id],bag)[id]??{};
  return {charId:id,bag:bag.filter(g=>Object.values(row).includes(g.id)),row};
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
      grade:Number.isSafeInteger(g.grade)?Math.max(0,Math.min(GEAR_GRADES.length-1,g.grade)):0,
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

// ---- 装備専用の依頼（訓練施設）----
// 依頼はスタミナを使い、依頼ボスとの弾幕戦になる（js/core/gear-raid.js）。
// 制限時間内に倒すと装備が届く。時間切れ・HP切れは失敗（スタミナは戻らない）。
// 依頼は章のボスを倒すと解放され、章をクリアすると依頼の種類（minChapter）と装備の品質（GEAR_GRADES）が増える。
// cost＝スタミナ、limit＝制限時間（秒）、hp＝ボスの体力、mult＝弾の密度と速さの倍率。
const GEAR_QUESTS=[
  {id:'small',name:'小さな依頼',cost:3,limit:40,hp:160,mult:1,minChapter:1,maxGrade:0,boss:'校庭の迷い獣'},
  {id:'letter',name:'手紙の依頼',cost:6,limit:60,hp:280,mult:1.15,minChapter:2,maxGrade:1,boss:'封蝋の番人'},
  {id:'big',name:'大口の依頼',cost:10,limit:90,hp:450,mult:1.3,minChapter:3,maxGrade:2,boss:'学園の番人'},
];
const GEAR_QUEST_REFUND_MS=60*1000;
let equipQuest=null;                  // {id,start,cap} 挑戦中の依頼（旧データは end も持つ）
let gearQuestMessage='';

// クリアした章の数（最終ステージをクリアした章）
function clearedChapterCount(){
  return CAMPAIGN_CHAPTERS.filter(c=>campaignIndex(c.lastStage)<campaignSave.cleared).length;
}
const gearQuestById=id=>GEAR_QUESTS.find(q=>q.id===id)||null;

// 弾幕戦の途中で閉じた依頼は失敗扱い（end を持たない挑戦中の依頼は読み込まない）。
// 旧方式（時間待ち）の依頼は end を持つので、完了していれば受け取れる。
function readEquipQuest(raw){
  const q=gearQuestById(raw?.id);
  if(!q||!Number.isSafeInteger(raw.start)||!Number.isSafeInteger(raw.end)||raw.end<raw.start)return null;
  return {id:q.id,start:raw.start,end:raw.end,cap:Number.isSafeInteger(raw.cap)?Math.max(0,Math.min(GEAR_GRADES.length-1,raw.cap)):0};
}

// 依頼を出す。結果は 'ok' | 'locked' | 'busy' | 'stamina'。
function startGearQuest(id){
  const q=gearQuestById(id);
  if(!q||clearedChapterCount()<q.minChapter)return 'locked';
  if(equipQuest)return 'busy';
  const current=staminaStatus();
  if(current.amount<q.cost)return 'stamina';
  trainingStamina={amount:current.amount-q.cost,stamp:current.stamp};
  equipQuest={id:q.id,start:Date.now(),cap:Math.min(clearedChapterCount(),q.maxGrade)};
  gearQuestMessage='';
  save();renderGearQuest();
  openGearRaid(q,equipQuest);
  return 'ok';
}

// 撤退。開始から1分以内ならスタミナを戻す。戻ったかどうかを返す。
function cancelGearQuest(){
  if(!equipQuest)return false;
  const q=gearQuestById(equipQuest.id);
  const refunded=Date.now()-equipQuest.start<=GEAR_QUEST_REFUND_MS;
  if(refunded){
    const current=staminaStatus();
    trainingStamina={amount:Math.min(STAMINA_MAX,current.amount+q.cost),stamp:current.stamp};
  }
  equipQuest=null;gearQuestMessage=refunded?'撤退しました。スタミナは戻りました。':'撤退しました。スタミナは戻りません。';
  save();renderGearQuest();
  return refunded;
}

// 完了した依頼の装備を受け取る。受け取れたら true。
function claimGearQuest(){
  if(!equipQuest?.end||Date.now()<equipQuest.end)return false;
  const slot=GEAR_SLOTS[Math.floor(Math.random()*GEAR_SLOTS.length)];
  const grade=Math.floor(Math.random()*(equipQuest.cap+1));
  const g=makeGear(slot.key,grade);
  equipQuest=null;
  gearQuestMessage=`${slot.label}の${describeGear(g)}を手に入れました。`;
  save();renderGearQuest();renderGear();
  return true;
}

function renderGearQuest(){
  const list=$('gearQuestList');
  if(!list)return;
  const now=Date.now(),cleared=clearedChapterCount();
  const status=$('gearQuestStatus'),action=$('gearQuestAction');
  if(equipQuest?.end){
    const q=gearQuestById(equipQuest.id),done=now>=equipQuest.end;
    const remain=Math.max(0,equipQuest.end-now),min=Math.floor(remain/60000),sec=Math.floor(remain/1000)%60;
    status.textContent=done?`${q.name}が完了しました。受け取ってください。`:`${q.name}を進行中（残り ${min}:${String(sec).padStart(2,'0')}）`;
    const b=document.createElement('button');
    b.className='chip';b.type='button';
    if(done){
      b.textContent='装備を受け取る';b.onclick=()=>claimGearQuest();
    }else{
      const refundable=now-equipQuest.start<=GEAR_QUEST_REFUND_MS;
      b.textContent=refundable?`撤退（スタミナ ${q.cost} が戻ります）`:'撤退（スタミナは戻りません）';
      b.onclick=()=>cancelGearQuest();
    }
    action.replaceChildren(b);
  }else{
    status.textContent='依頼を選んでください。';
    action.replaceChildren();
  }
  const amount=staminaStatus().amount;
  list.replaceChildren(...GEAR_QUESTS.map(q=>{
    const b=document.createElement('button');
    b.className='chip';b.type='button';
    const locked=cleared<q.minChapter;
    const grades=GEAR_GRADES.slice(0,Math.min(cleared,q.maxGrade)+1).map(g=>g.label).join('〜');
    b.textContent=locked?`${q.name}（第${q.minChapter}章のボス撃破で解放）`:`${q.name}　スタミナ${q.cost}・${q.limit}秒以内に${q.boss}を撃破・${grades}`;
    b.disabled=locked||!!equipQuest||amount<q.cost;
    b.onclick=()=>{const r=startGearQuest(q.id);gearQuestMessage={busy:'すでに依頼を進行中です。',stamina:'スタミナが足りません。'}[r]??'';renderGearQuest();};
    return b;
  }));
  $('gearQuestResult').textContent=gearQuestMessage;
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
