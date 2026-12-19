// ---- AI補助 ----
function nearest(list,x,y){
  let best=null,bd=Infinity;
  for(const e of list){const d=Math.hypot(e.x-x,e.y-y);if(d<bd){bd=d;best=e;}}
  return best;
}
function avgX(list){return list.length?list.reduce((s,a)=>s+a.x,0)/list.length:WW()/2;}

// 距離・突破の近さ・耐久はおおむね0〜1。大きい重みほど優先。
const AI_WEIGHTS={
  AR:{near:1, breach:0, engaged:2, durable:0, finish:0},
  SR:{near:0, breach:0, engaged:0, durable:1, finish:0},
  // 爆発魔法：近くの敵をまとめて狙う（爆発で周りもまとめて削る）
  MAGIC:{near:1, breach:0, engaged:1, durable:0, finish:0},
  // 範囲魔法：敵が固まっている場所を狙う（陣の中で長く当てる）
  ZONE:{near:1, breach:0, engaged:1, durable:0, finish:0},
  // 召喚魔法：倒せそうな敵を優先して、ゴーレムを向かわせる
  SUMMON:{near:1, breach:0, engaged:0, durable:0, finish:2}
};

function incomingDamage(enemies,bullets){
  const alive=new Set(enemies), pending=new Map();
  for(const b of bullets){
    const t=b.target;
    if(!alive.has(t)||b.hit.has(t))continue;
    const distance=Math.max(0,Math.hypot(t.x-b.x,t.y-b.y)-(t.r+4));
    if(b.life<=0||b.life*700<distance)continue;
    pending.set(t,(pending.get(t)||0)+enemyDamageAmount(t,b.dmg,b.element));
  }
  return pending;
}

function pickTarget(wpn,cands,x,range,damage,pending,y=TY(),element){
  // 重みが未登録の武器でも止まらないよう、標準（AR）の重みで代用する
  const w=AI_WEIGHTS[wpn]??AI_WEIGHTS.AR;
  let best=null,bestScore=-Infinity;
  for(const e of cands){
    if(e.hp<=(pending.get(e)||0))continue;
    const near=1-Math.hypot(e.x-x,e.y-y)/range;
    const breach=(e.y+20)/(WALL()+20);
    const durable=e.max/(e.max+40);
    const score=near*w.near+breach*w.breach+(e.engaged?w.engaged:0)+
      durable*w.durable+(e.hp<=(pending.get(e)||0)+enemyDamageAmount(e,damage,element)?w.finish:0);
    if(score>bestScore){best=e;bestScore=score;}
  }
  return best;
}



// 武器種ごとの移動判断（画面上の敵の状況を見て動く）
function moveAlly(a,dt,alive,R){
  // 探索・救出でAUTO（移動と射撃）がオンのときは、目的地へ向かって歩く（射撃はそのまま自動）
  const mission=R.autoMove?.[a.owner]?missionObjective(R.stage):null;
  if(mission&&mission.kind!=='defend'){
    const goal=missionGuide(R,a);
    if(goal){walkTo(a,goal.x,goal.y,dt);return;}
  }
  if(roamMission()&&a.owner===CPU_OWNER){
    const lead=nearest(alive.filter(v=>v.owner>=0),a.x,a.y);
    if(lead&&Math.hypot(lead.x-a.x,lead.y-a.y)>65){walkTo(a,lead.x,lead.y,dt);return;}
  }
  const w=weaponOf(a.c);
  const enemies=R.enemies;
  if(a.c.wpn==='BLADE'){
    const e=nearest(enemies.filter(e=>e.hp>0&&e.y>=-e.r),a.x,a.y);
    if(e&&Math.hypot(e.x-a.x,e.y-a.y)>unitRange(a,R)*.73)walkTo(a,e.x,e.y,dt);
    else if(!e)walkTo(a,a.x,TY(),dt);
    return;
  }
  // Once arrivals stop, collect enemies parked beyond the line; do not abandon the front to chase fresh spawns.
  if(R.phaseT>=phaseSecondsOf(R.stage)){
    const target=nearest(enemies.filter(e=>e.hp>0&&e.breached),a.x,a.y);
    if(target&&Math.hypot(target.x-a.x,target.y-a.y)>unitRange(a,R)*.88){
      walkTo(a,target.x,target.y,dt);return;
    }
  }
  const free=enemies.filter(e=>!e.engaged);
  let tx=a.x,spd=MOVE_SPEED;

  if(a.hp/a.maxHp<0.3){
    // 瀕死：画面端へ退避（速度は落ちる）
    const ne=nearest(enemies,a.x,TY());
    if(ne)tx=ne.x<WW()/2?WW()-30:30;
    spd*=0.6;
  }else{
    switch(a.c.wpn){
      case 'SUMMON': {const e=nearest(free,a.x,TY());if(e)tx=e.x;break;}
      case 'ZONE':{let e=null;for(const f of free)if(!e||f.y>e.y)e=f;if(e)tx=e.x;else tx=avgX(alive);break;}
      case 'AR': tx=avgX(alive);break;
      case 'SR': {const e=nearest(enemies,a.x,TY());if(e)tx=e.x<WW()/2?WW()-40:40;break;}
    }
  }
  const step=spd*trait(a,'speed')*dt;
  a.x=clamp(a.x+clamp(tx-a.x,-step,step),18,WW()-18);
}


