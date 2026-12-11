// ---- AI補助 ----
function magCapacity(c,mul,lv=1){return Math.max(1,Math.round(MAG[c.wpn]*mul*(c.passive.stat==='mag'?charMul(c,lv):1)));}
function magOf(a){return magCapacity(a.c,stOf(run,a.owner).magMul,charLvOf(run,a.owner));}
function refill(a){a.ammo=a.loadedMag=magOf(a);a.reloadCd=a.reloadTotal=0;}
function nearest(list,x,y){
  let best=null,bd=Infinity;
  for(const e of list){const d=Math.hypot(e.x-x,e.y-y);if(d<bd){bd=d;best=e;}}
  return best;
}
function avgX(list){return list.length?list.reduce((s,a)=>s+a.x,0)/list.length:W/2;}

// 距離・突破の近さ・耐久はおおむね0〜1。大きい重みほど優先。
const AI_WEIGHTS={
  HG:{near:1, breach:0, engaged:0, durable:0, finish:2},
  SMG:{near:0, breach:1, engaged:0, durable:0, finish:0},
  AR:{near:1, breach:0, engaged:2, durable:0, finish:0},
  SR:{near:0, breach:0, engaged:0, durable:1, finish:0}
};
const AI_RELOAD={remainingRatio:0.2, maxEnemies:2, safetyTime:0.35};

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
  const w=AI_WEIGHTS[wpn];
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

function startReload(a){
  a.reloadCd=a.reloadTotal=RELOAD[a.c.wpn]*stOf(run,a.owner).reloadMul*trait(a,'reload');
  soundEvent(run,'reload',a.owner);
}

function canEarlyReload(a,R,range){
  if(a.ammo>Math.floor(magOf(a)*AI_RELOAD.remainingRatio)||
     R.enemies.length>AI_RELOAD.maxEnemies||
     R.allies.some(b=>b!==a&&b.hp>0&&b.reloadCd>0))return false;
  const window=RELOAD[a.c.wpn]*stOf(R,a.owner).reloadMul*trait(a,'reload')+AI_RELOAD.safetyTime;
  // 横の移動は変わりやすいため、高さだけで安全側に判定する。
  return !R.enemies.some(e=>e.y>=a.y-range-Math.max(0,e.vy)*window);
}

// 武器種ごとの移動判断（画面上の敵の状況を見て動く）
function moveAlly(a,dt,alive,R){
  const w=weaponOf(a.c);
  const enemies=R.enemies;
  if(a.c.wpn==='BLADE'){
    const e=nearest(enemies.filter(e=>e.hp>0&&e.y>=-e.r),a.x,a.y);
    if(e&&Math.hypot(e.x-a.x,e.y-a.y)>unitRange(a,R)*.73)walkTo(a,e.x,e.y,dt);
    else if(!e)walkTo(a,a.x,TY(),dt);
    return;
  }
  // Once arrivals stop, collect enemies parked beyond the line; do not abandon the front to chase fresh spawns.
  if(R.phaseT>=PHASE_SECONDS){
    const target=nearest(enemies.filter(e=>e.hp>0&&e.breached),a.x,a.y);
    if(target&&Math.hypot(target.x-a.x,target.y-a.y)>unitRange(a,R)*.88){
      walkTo(a,target.x,target.y,dt);return;
    }
  }
  const free=enemies.filter(e=>!e.engaged);
  let tx=a.x,spd=w.speed;

  if(a.hp/a.maxHp<0.3){
    // 瀕死：画面端へ退避（速度は落ちる）
    const ne=nearest(enemies,a.x,TY());
    if(ne)tx=ne.x<W/2?W-30:30;
    spd*=0.6;
  }else{
    switch(a.c.wpn){
      case 'HG': {const e=nearest(free,a.x,TY());if(e)tx=e.x;break;}
      case 'SMG':{let e=null;for(const f of free)if(!e||f.y>e.y)e=f;if(e)tx=e.x;else tx=avgX(alive);break;}
      case 'AR': tx=avgX(alive);break;
      case 'SR': {const e=nearest(enemies,a.x,TY());if(e)tx=e.x<W/2?W-40:40;break;}
    }
  }
  const step=spd*trait(a,'speed')*dt;
  a.x=clamp(a.x+clamp(tx-a.x,-step,step),18,W-18);
}

