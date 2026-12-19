// ---- 更新 ----
// ---- アクション戦闘：ホスト（ソロでは端末自身）が計算 ----
// ---- 戦場の広さとカメラ（段階1の土台）。今は世界＝画面の大きさで、見た目は変わらない ----
// 世界を広げるときは WORLD_SCALE_X / WORLD_SCALE_Y を大きくする。戦場の座標は WW()・WH() を使う。
const WORLD_SCALE_X=3,WORLD_SCALE_Y=3;
// 探索・救出はもっと広い世界（ヴァンパイアサバイバー風）。防衛と通常の迎撃は従来の広さ
// 探索・救出の世界は学園の300倍（端まで行けない広さ＝実質無限）。端の判定は残してある
const ROAM_SCALE_X=300,ROAM_SCALE_Y=300;
const WW=()=>W*(roamMission()?ROAM_SCALE_X:WORLD_SCALE_X),WH=()=>H*(roamMission()?ROAM_SCALE_Y:WORLD_SCALE_Y);
const camera={x:0,y:0};
// 自分の操作キャラを画面の中央に置く（世界の端では止める）
function updateCamera(R){
  const a=R?manualUnit(R,mySlot()):null;
  const maxX=Math.max(0,WW()-W),maxY=Math.max(0,WH()-H);
  camera.x=a?clamp(a.x-W/2,0,maxX):0;
  camera.y=a?clamp(a.y-H/2,0,maxY):0;
}
function charLvOf(R,s){return R?.charLv?.[s]??1;}
function charMul(c,lv){return 1+(c.passive.mul-1)*lv;}
function trait(a,key){
  const passive=a.c.passive.stat===key?charMul(a.c,charLvOf(run,a.owner)):1;
  // 移動速度の強化（移動速度アップのカード）は、取った人の味方の移動だけに効く
  const moveUp=key==='speed'?(stOf(run,a.owner).moveMul??1):1;
  return passive*equipMul(a.c.name,key==='dmg'?'atk':key,a.owner)*moveUp;
}
// 迎撃学園（拠点）は世界の中心に固定。敵は周りから、この縁へ向かってくる。
// 全キャラ共通の基礎移動速度（武器による差はなし。個人の速さ特性で増減する）
const MOVE_SPEED=170;
const BASE_R=60; // 学園の縁（表示幅120pxに合わせた突破半径）
const BASE_CENTER=()=>({x:WW()/2,y:WH()/2});
// 出撃時の味方の出現位置。run がまだ無い作成時でも、探索・救出の広い世界に合わせた中心を使う
const spawnCenterFor=stage=>{const m=missionObjective(stage);const roam=!!m&&m.kind!=='defend';return{x:W*(roam?ROAM_SCALE_X:WORLD_SCALE_X)/2,y:H*(roam?ROAM_SCALE_Y:WORLD_SCALE_Y)/2};};
// 最初は遮蔽物を置かない。遮蔽物・設備は学園から出す（電撃銃・バリア）
function makeCover(){return [];}
function unitRange(a,R){
  const S=stOf(R,a.owner);
  if(a.c.wpn==='BLADE')return weaponOf(a.c).range+S.rangeAdd*.45;
  return (weaponOf(a.c).range+S.rangeAdd)*trait(a,'range');
}
function bladeSwing(R,a,angle,radius,damage,arc,markSeconds=0){
  let hits=0;
  const ox=a.x,oy=a.y;
  const cx=Math.cos(angle),cy=Math.sin(angle),edge=Math.cos(arc);
  for(const e of R.enemies){
    if(e.hp<=0||e.y<-e.r||e.flying)continue;
    const dx=e.x-ox,dy=e.y-oy,d=Math.hypot(dx,dy);
    if(d>radius||arc<Math.PI&&d>1&&(cx*dx+cy*dy)/d<edge)continue;
    const used=damageEnemy(e,damage,a.c.element);
    if(used>0){
      hits++;
      // 刀のダメージ数字を、弾と同じように出す（属性倍率の表示つき）
      const mult=elementMultiplier(a.c.element,e.element);
      pop(e.x,e.y-e.r,String(Math.ceil(used))+hitMultiplierText(mult),mult>1?'#ffe19b':mult<1?'#a4c4e2':'#fff');
      if(markSeconds&&e.hp>0)e.mark=Math.max(e.mark||0,markSeconds);
    }
  }
  a.gunAngle=angle;a.flash=.16;
  (R.slashes??=[]).push({x:ox,y:oy,angle,radius,arc,t:.22,element:a.c.element});
  soundEvent(R,'blade',a.owner);
  return hits;
}
function updateBlade(a,R,aim,dt){
  a.fireCd-=dt;
  if(a.fireCd>0)return;
  const range=unitRange(a,R);
  const target=aim||nearest(R.enemies.filter(e=>e.hp>0&&!e.flying&&e.y>=-e.r&&Math.hypot(e.x-a.x,e.y-a.y)<=range),a.x,a.y);
  if(!target)return;
  const angle=Math.hypot(target.x-a.x,target.y-a.y)>1?Math.atan2(target.y-a.y,target.x-a.x):(a.gunAngle??-Math.PI/2);
  bladeSwing(R,a,angle,range*(stOf(R,a.owner).areaMul??1),baseAttack(a.c,a.level,a.promoted,a.studentLevel)*stOf(R,a.owner).dmgMul,1.03);
  a.fireCd=1/(weaponOf(a.c).rate*1.5*stOf(R,a.owner).rateMul*(a.boost>0?a.boostMul:1));
  if(aim){aim.spent=true;if(!aim.held)R.aim[a.owner]=null;}
}
function damageUnit(a,dmg,element){
  if(a.hp<=0)return;
  const affinity=elementMultiplier(element,a.c.element);
  // 防御力ぶん、受けるダメージが減る（防御 ÷（防御＋100））
  const def=defenseOf(a.c,a.studentLevel);
  const amount=dmg*affinity*trait(a,'guard')*(a.guard>0?a.guardMul:1)*(100/(100+def));
  a.hp=Math.max(0,a.hp-amount);
  pop(a.x,a.y-38,'-'+Math.ceil(amount)+hitMultiplierText(affinity),affinity<1?'#a4e0ff':'#ff8080');
}
function enemyDamageAmount(e,dmg,element){
  return dmg*elementMultiplier(element,e.element)*(e.mark>0?1.3:1);
}
function damageEnemy(e,dmg,element){
  const actual=Math.min(Math.max(0,e.hp),enemyDamageAmount(e,dmg,element));
  if(actual<=0)return 0;
  e.hp-=actual;
  return actual;
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function walkTo(a,x,y,dt){
  x=clamp(x,18,WW()-18);y=clamp(y,18,WH()-13);
  const waypoint=streetWaypoint(a,x,y);x=waypoint.x;y=waypoint.y;
  const dx=x-a.x,dy=y-a.y,len=Math.hypot(dx,dy)||1;
  const m=Math.min(1,MOVE_SPEED*trait(a,'speed')*dt/len);
  streetMove(a,a.x+dx*m,a.y+dy*m);
}
function manualUnit(R,owner){
  if(owner<0)return null;
  return R.allies.find(a=>a.owner===owner&&a.idx===R.controlled[owner]&&a.hp>0)||
    R.allies.find(a=>a.owner===owner&&a.hp>0)||null;
}
function applyControl(owner,m){
  if(!run||run.over||run.paused||owner<0||owner>=COOP_SLOTS)return;
  if((m.kind==='autoMove'||m.kind==='autoSkill')&&typeof m.on==='boolean'){
    run[m.kind][owner]=m.on;
    if(m.kind==='autoMove'){run.moves[owner]=run.aim[owner]=run.lastPoint[owner]=null;}
    if(run.online)N.snapshot();
    return;
  }
  if(run.autoMove[owner]&&['move','moveStop','aim','stop'].includes(m.kind))return;
  if(m.kind==='select'&&Number.isInteger(m.idx)&&run.allies.some(a=>a.owner===owner&&a.idx===m.idx&&a.hp>0)){
    run.controlled[owner]=m.idx;run.moves[owner]=null;run.aim[owner]=null;
  }else if(m.kind==='moveStop'){
    run.moves[owner]=null;
  }else if(m.kind==='move'&&Number.isFinite(m.dx)&&Number.isFinite(m.dy)){
    const dx=clamp(m.dx,-1,1),dy=clamp(m.dy,-1,1),norm=Math.max(1,Math.hypot(dx,dy));
    run.moves[owner]=Math.hypot(dx,dy)>.001?{dx:dx/norm,dy:dy/norm,t:.30}:null;
  }else if(m.kind==='skill'){
    const a=manualUnit(run,owner);
    // 狙いの操作はなし。スキルは近くの敵を自動で狙う
    if(a)triggerSkill(run,a,null);
  }
}
let shotStyleTag=null;   // 追加武器を撃つ間だけ、その武器IDを入れる（弾の見た目に使う）
function bulletAt(R,a,x,y,{target=null,damage,range,angle=0,pierce=false,skill=false,radius=3,blast=false}){
  const main=Math.atan2(y-(a.y-15),x-a.x),theta=main+angle,speed=700;
  a.gunAngle=main;a.flash=.145;
  if(!skill)soundEvent(R,a.c.wpn,a.owner);
  const off=gunOffset(main),reach=(GUN_ART[a.c.wpn]??GUN_ART.AR).length;
  const sx=a.x+off.x+Math.cos(theta)*reach,sy=a.y+off.y+Math.sin(theta)*reach;
  R.bullets.push({x:sx,y:sy,vx:Math.cos(theta)*speed,vy:Math.sin(theta)*speed,target,hit:new Set(),
    life:target?Math.min(3,range/500+.25):range/speed,dmg:damage,element:a.c.element,owner:a,pierce,skill,radius,blast,style:shotStyleTag??a.c.wpn,
    blastR:ROCKET_BLAST_RADIUS*(stOf(R,a.owner).areaMul??1)});
}
function triggerSkill(R,a,point){
  const skill=a.c.active,{kind,p1,p2}=skill;
  if(R.over||R.paused||a.hp<=0||a.skillCd>0)return false;
  if(a.owner===0)tutorialHint(R,'skill');
  const near=nearest(R.enemies.filter(e=>e.hp>0),a.x,a.y);
  const pos=point||near||{x:a.x,y:Math.max(0,a.y-160)};
  if((kind==='burst'||kind==='slow')&&!R.enemies.some(e=>e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<=p1))return false;
  if((kind==='repair'||kind==='repairAll')&&!R.cover.some(w=>!w.temp&&w.hp<w.max))return false;
  const wounded=R.allies.filter(v=>v.hp>0&&v.hp<v.maxHp&&Math.hypot(v.x-a.x,v.y-a.y)<=p1).sort((b,c)=>b.hp/b.maxHp-c.hp/c.maxHp);
  if((kind==='heal'||kind==='healOne')&&!wounded.length)return false;
  const marked=kind==='mark'?nearest(R.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<=p1),pos.x,pos.y):null;
  if(kind==='mark'&&!marked)return false;
  if(kind==='bladeRing'&&!R.enemies.some(e=>e.hp>0&&e.y>=-e.r&&Math.hypot(e.x-a.x,e.y-a.y)<=p1)&&!R.enemyShots.some(b=>Math.hypot(b.x-a.x,b.y-a.y)<=p1))return false;
  if(kind==='bladeStep'&&!point&&(!near||Math.hypot(near.x-a.x,near.y-a.y)>p1+58))return false;
  if(kind==='bladeMoon'&&!R.enemies.some(e=>e.hp>0&&e.y>=-e.r&&Math.hypot(e.x-a.x,e.y-a.y)<=p1))return false;
  a.skillCd=SKILL_COOLDOWN;
  if(kind==='boost'||kind==='teamboost')for(const v of (kind==='boost'?[a]:R.allies)){if(v.hp>0){v.boost=Math.max(v.boost,p1);v.boostMul=Math.max(v.boostMul,p2);}}
  if(kind==='quickHeal')a.hp=Math.min(a.maxHp,a.hp+p2);
  if(kind==='guard'||kind==='teamguard'||kind==='nearGuard')for(const v of (kind==='guard'?[a]:kind==='nearGuard'?R.allies.filter(v=>Math.hypot(v.x-a.x,v.y-a.y)<=155):R.allies)){
    if(v.hp>0){v.guard=Math.max(v.guard,p1);v.guardMul=Math.min(v.guardMul,p2);}
  }
  if(kind==='heal'||kind==='healOne')for(const v of (kind==='heal'?wounded:wounded.slice(0,1)))v.hp=Math.min(v.maxHp,v.hp+p2);
  if(kind==='repair'||kind==='repairAll')for(const w of R.cover.filter(w=>!w.temp&&w.hp<w.max).sort((b,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(a.x-c.x,a.y-c.y)).slice(0,p1))w.hp=Math.min(w.max,w.hp+p2);
  if(marked)marked.mark=p2;
  if(kind==='bladeStep'||kind==='bladeMoon'){
    const dx=pos.x-a.x,dy=pos.y-a.y,d=Math.hypot(dx,dy);
    const angle=d>1?Math.atan2(dy,dx):(a.gunAngle??-Math.PI/2);
    if(kind==='bladeStep'){
      const dash=Math.max(0,Math.min(p1,d-(near===pos?26:0)));
      streetMove(a,clamp(a.x+Math.cos(angle)*dash,18,WW()-18),clamp(a.y+Math.sin(angle)*dash,18,WH()-13));
      if(a.owner>=0&&manualUnit(R,a.owner)===a)R.moves[a.owner]=null;
      a.guard=Math.max(a.guard,3);a.guardMul=Math.min(a.guardMul,.7);
      bladeSwing(R,a,angle,63,p2,1.08);
    }else bladeSwing(R,a,angle,p1,p2,1.40,5);
  }
  if(kind==='bladeRing'){
    bladeSwing(R,a,a.gunAngle??-Math.PI/2,p1,p2,Math.PI);
    R.enemyShots=R.enemyShots.filter(b=>Math.hypot(b.x-a.x,b.y-a.y)>p1);
  }
  if(kind==='barrier'){
    R.cover=R.cover.filter(w=>!w.temp||w.owner!==a.owner);
    R.cover.push({x:a.x,y:a.y-26,w:92,h:12,hp:p2,max:p2,temp:true,t:p1,owner:a.owner});
  }
  if(kind==='burst'||kind==='slow'){
    for(const e of R.enemies)if(Math.hypot(e.x-pos.x,e.y-pos.y)<=p1){
      if(kind==='slow')e.slow=Math.max(e.slow||0,p2);else damageEnemy(e,p2,a.c.element);
    }
    pop(pos.x,pos.y,kind==='slow'?'減速':'爆発','#e4afff');
  }
  if(kind==='pierce'||kind==='pierceWide'||kind==='fan'||kind==='triple'){
    const count=kind==='pierce'?1:p1;
    for(let i=0;i<count;i++)bulletAt(R,a,pos.x,pos.y,{damage:p2,range:Math.hypot(WW(),WH()),angle:(i-(count-1)/2)*(kind==='triple'?.13:.18),pierce:kind!=='fan',skill:true,radius:kind==='pierceWide'?12:3});
  }
  pop(a.x,a.y-48,skill.name,'#ffd690');soundEvent(R,'skill',a.owner);
  return true;
}
function circleHit(x,y,dx,dy,cx,cy,r){
  const px=x-cx,py=y-cy,A=dx*dx+dy*dy,C=px*px+py*py-r*r;
  if(C<=0)return 0;
  if(A===0)return Infinity;
  const B=px*dx+py*dy,D=B*B-A*C;
  const t=D>=0?(-B-Math.sqrt(D))/A:Infinity;
  return t>=0&&t<=1?t:Infinity;
}
function coverHit(x,y,dx,dy,w){
  let lo=0,hi=1;
  for(const [v,d,min,max] of [[x,dx,w.x-w.w/2,w.x+w.w/2],[y,dy,w.y-w.h/2,w.y+w.h/2]]){
    if(Math.abs(d)<.0001){if(v<min||v>max)return Infinity;continue;}
    const p=(min-v)/d,q=(max-v)/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
    if(lo>hi)return Infinity;
  }
  return lo;
}
function damageCover(R,wall,damage){
  if(wall.hp<=0)return;
  wall.hp=Math.max(0,wall.hp-damage);
  soundEvent(R,'cover');
  if(wall.hp===0&&!wall.temp)pop(wall.x,wall.y-17,'遮蔽物破壊','#ffbd8b');
}
function advanceEnemyBullets(R,dt){
  R.enemyShots=R.enemyShots.filter(b=>{
    b.life-=dt;
    if(b.homing){const t=nearest(R.allies.filter(a=>a.hp>0),b.x,b.y);if(t)b.vx=clamp(b.vx+Math.sign(t.x-b.x)*150*dt,-200,200);}
    const dx=b.vx*dt,dy=b.vy*dt;
    const building=streetSegment(b.x,b.y,dx,dy);
    let t=building.t,wall=null,ally=null,hitG=null;
    for(const c of R.cover)if(c.hp>0){const k=coverHit(b.x,b.y,dx,dy,c);if(k<t){t=k;wall=c;}}
    for(const a of R.allies)if(a.hp>0){
      const k=circleHit(b.x,b.y,dx,dy,a.x,a.y-5,12);
      if(k<t){t=k;ally=a;wall=null;hitG=null;}
    }
    for(const g of R.golems)if(g.hp>0){
      const k=circleHit(b.x,b.y,dx,dy,g.x,g.y-9,12);
      if(k<t){t=k;ally=null;wall=null;hitG=g;}
    }
    if(wall){damageCover(R,wall,b.dmg);return false;}
    if(hitG){damageGolem(hitG,b.dmg);soundEvent(R,'hit');return false;}
    if(ally){damageUnit(ally,b.dmg,b.element);soundEvent(R,'hit',ally.owner);return false;}
    if(building.t!==Infinity)return false;
    b.x+=dx;b.y+=dy;
    return b.life>0&&b.y<=WH()+12&&b.x>=-12&&b.x<=WW()+12;
  });
}
const BLAST_FX_TIME=.36,BLAST_FX_LIMIT=24;
// 爆発の範囲（薄い赤い円）は、爆発の光より少し長く残す
const BLAST_RANGE_TIME=.6;
function addBlastImpact(R,x,y,tier,element){
  const effects=R.blastImpacts??=[];
  if(effects.length>=BLAST_FX_LIMIT)effects.shift();
  effects.push({x,y,tier,element:element??null,life:BLAST_FX_TIME});
}
function tickBlastImpacts(R,dt){
  if(!R.blastImpacts?.length)return;
  for(let i=R.blastImpacts.length-1;i>=0;i--){
    const fx=R.blastImpacts[i];
    fx.life-=dt;fx.zone=Math.max(0,(fx.zone??0)-dt);
    if(fx.life<=1e-6&&fx.zone<=0)R.blastImpacts.splice(i,1);
  }
}
// 爆発（ロケット）：着弾点の周りの敵にダメージ。当たった敵は弾が処理するので除く。
const ROCKET_BLAST_RADIUS=58;
function blastAt(R,b,center){
  R.blastImpacts??=[];
  const rad=b.blastR??ROCKET_BLAST_RADIUS;
  R.blastImpacts.push({x:center.x,y:center.y,element:b.element,tier:1,life:BLAST_FX_TIME,zone:BLAST_RANGE_TIME,radius:rad});
  for(const e of R.enemies){
    if(e===center||e.hp<=0||Math.hypot(e.x-center.x,e.y-center.y)>rad+(e.r||0))continue;
    const used=damageEnemy(e,b.dmg*.6,b.element);
    if(used)pop(e.x,e.y-e.r,String(Math.ceil(used)),'#ffd08a');
  }
}
function advancePlayerBullets(R,dt){
  const alive=new Set(R.enemies.filter(e=>e.hp>0));
  R.bullets=R.bullets.filter(b=>{
    const step=Math.min(dt,b.life);b.life-=dt;
    if(step<=0)return false;
    if(b.target&&alive.has(b.target)&&!b.hit.has(b.target)){
      const dx=b.target.x-b.x,dy=b.target.y-b.y,len=Math.hypot(dx,dy)||1;
      b.vx=dx/len*700;b.vy=dy/len*700;
    }
    const dx=b.vx*step,dy=b.vy*step;
    const building=streetSegment(b.x,b.y,dx,dy,b.radius||3);
    const hits=[];
    for(const e of R.enemies)if(e.hp>0&&!b.hit.has(e)){
      const t=circleHit(b.x,b.y,dx,dy,e.x,e.y,e.r+(b.radius||3));if(t!==Infinity&&t<building.t)hits.push([t,e]);
    }
    hits.sort((a,b)=>a[0]-b[0]);
    for(const [impact,e] of hits){
      if(e.hp<=0)continue;b.hit.add(e);
      const mult=elementMultiplier(b.element,e.element),used=damageEnemy(e,b.dmg,b.element);
      if(used){pop(e.x,e.y-e.r,String(Math.ceil(used))+hitMultiplierText(mult),mult>1?'#ffe19b':mult<1?'#a4c4e2':'#fff');soundEvent(R,'hit',b.owner?.owner??-1);}
      if(b.blast)blastAt(R,b,e);
      if(!b.pierce)return false;
    }
    if(building.t!==Infinity)return false;
    b.x+=dx;b.y+=dy;
    return b.life>0&&b.y>-40&&b.y<WH()+30&&b.x>-40&&b.x<WW()+40;
  });
}

// ボスは周りから学園へ向かい、学園の外側の一定距離で止まって攻撃する。
// 攻撃の筋は「ボス→学園」の向きに伸びる。左右の並びは進む向きと直角に取る。
const bossLanes=()=>[-56,0,56];
const beaconLanes=e=>e.attackCount%2?[-96,0,96]:[-48,48];
const bossStandoff=e=>BASE_R+e.r+34;
function bossFireDir(e){const c=BASE_CENTER(),dx=c.x-e.x,dy=c.y-e.y,d=Math.hypot(dx,dy)||1;return{x:dx/d,y:dy/d};}
function beginChapterBoss(R,boss){
  const group=R.online?Math.max(1,N.activeSlots().length):1;
  const hp=boss.hp*(1+.4*(group-1));
  // 通常の敵と同じく、世界の周り（学園を囲む円）のどこかから現れる
  const c0=BASE_CENTER(),ringR=Math.min(WW(),WH())/2-6,ang=rnd()*Math.PI*2;
  const e={type:'tank',boss:true,element:boss.element??null,x:c0.x+Math.cos(ang)*ringR,y:c0.y+Math.sin(ang)*ringR,
    vy:boss.speed,r:boss.radius,hp,max:hp,dmg:boss.damage,iv:boss.interval,atk:1.6,attackCount:0,engaged:false};
  if(R.stage?.event)e.atk=.94;
  R.bossStarted=true;
  R.enemies.unshift(e);
  pop(e.x,e.y-35,boss.name+' 出現','#ffe1a4');
  soundEvent(R,'card');
}
function updateChapterBoss(R,e,alive,dt){
  if(e.hp<=0)return;
  const c=BASE_CENTER(),toX=c.x-e.x,toY=c.y-e.y,toD=Math.hypot(toX,toY)||1,stand=bossStandoff(e);
  const boss=stageBoss(R.stage);
  const owl=boss?.pattern==='feathers',paper=boss?.pattern==='paper';
  if(toD>stand+.5){
    // まだ遠い：学園へ向かって進む（止まる距離を越えないように詰める）
    const step=Math.min(BOSS_SPEED_MUL*e.vy*dt*(e.slow>0?.4:1),toD-stand);
    const waypoint=streetWaypoint(e,c.x,c.y,e.r),distance=Math.hypot(waypoint.x-e.x,waypoint.y-e.y)||1;
    streetMove(e,e.x+(waypoint.x-e.x)/distance*step,e.y+(waypoint.y-e.y)/distance*step,e.r);
    e.engaged=false;
    e.orbit=null;
    return;
  }
  // 止まった後は、学園の周りを左右に揺れる（学園からの距離は保つ）
  if(e.orbit==null)e.orbit=Math.atan2(e.y-c.y,e.x-c.x);
  const sway=Math.sin(R.t*(paper?1.7:owl?1.35:.7))*(paper?86:owl?72:21)/stand;
  const theta=e.orbit+sway;
  e.x=c.x+Math.cos(theta)*stand;e.y=c.y+Math.sin(theta)*stand;
  const golemNear=nearest(R.golems.filter(g=>g.hp>0&&Math.hypot(g.x-e.x,g.y-e.y)<=GOLEM_SIGHT),e.x,e.y);
  const target=golemNear??nearest(alive.filter(a=>a.hp>0),e.x,e.y);
  if(!target)return;
  e.atk-=dt;e.engaged=e.atk<=.72;
  if(e.atk>0)return;
  e.atk=e.iv;e.engaged=false;
  const dir=bossFireDir(e),perp={x:-dir.y,y:dir.x};
  if(boss?.pattern==='charge'){
    for(const offset of [-21,0,21])R.enemyShots.push({x:e.x+perp.x*offset,y:e.y+perp.y*offset,vx:dir.x*285,vy:dir.y*285,dmg:e.dmg,element:e.element,life:2.0});
  }else if(boss?.pattern==='crossfire'){
    for(const lane of beaconLanes(e))for(const dx of [-11,11]){
      const o=lane+dx;
      R.enemyShots.push({x:e.x+perp.x*o,y:e.y+perp.y*o,vx:dir.x*235+perp.x*dx*1.1,vy:dir.y*235+perp.y*dx*1.1,dmg:e.dmg,element:e.element,life:2.4});
    }
    e.attackCount++;
  }else if(boss?.pattern==='lanes'){
    for(const lane of bossLanes())for(const dx of [-12,12]){
      const o=lane+dx;
      R.enemyShots.push({x:e.x+perp.x*o,y:e.y+perp.y*o,vx:dir.x*208,vy:dir.y*208,dmg:e.dmg,element:e.element,life:2.4});
    }
  }else{
    const angle=Math.atan2(target.y-e.y,target.x-e.x);
    const spread=paper?(e.attackCount++%2?[-.54,-.18,.18,.54]:[-.68,-.34,0,.34,.68]):owl?[-.56,-.28,0,.28,.56]:[-.32,0,.32];
    for(const offset of spread){
      const a=angle+offset,speed=owl?239-Math.abs(offset)*47:212;
      R.enemyShots.push({x:e.x,y:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,dmg:e.dmg,element:e.element,life:2.4});
    }
  }
  soundEvent(R,'enemy');
}

// Each lane is secured by its fixed cover, including the visible space beside it.
function stopAtCover(R,enemy,nextY,dt){
  if(enemy.breached||enemy.coverPassed||nextY<zoneTop()-enemy.r-9)return false;
  let lane=enemy.coverLane;
  if(lane==null){
    let best=Infinity;
    for(let i=0;i<R.cover.length;i++){
      const wall=R.cover[i];
      if(wall.temp)continue;
      const distance=Math.abs(wall.x-enemy.x);
      if(distance<best){best=distance;lane=i;}
    }
  }
  const wall=R.cover[lane];
  if(!wall||wall.temp)return false;
  const front=wall.y-wall.h/2-enemy.r;
  if(nextY<front)return false;
  if(enemy.y-enemy.r>wall.y+wall.h/2){enemy.coverPassed=true;return false;}
  enemy.coverLane=lane;
  const flank=Math.max(4,wall.w/2-enemy.r-2);
  const dx=clamp(enemy.x,wall.x-flank,wall.x+flank)-enemy.x;
  const step=Math.max(64,enemy.vy*.9)*dt;
  enemy.x+=clamp(dx,-step,step);
  const aligned=Math.abs(dx)<=step+1e-6;
  if(wall.hp<=0&&aligned){enemy.coverPassed=true;return false;}
  enemy.y=front;enemy.engaged=true;
  if(aligned&&enemy.atk<=0){
    enemy.atk=enemy.iv;
    damageCover(R,wall,enemy.dmg);
  }
  return true;
}
// ---- 範囲魔法・召喚魔法 ----
// 持ち主ごとの数は「1個＋アップグレード3回＝4個」まで（UPGRADE_MAX_LEVEL=3）
const ZONE_RADIUS=58,ZONE_LIFE=4,ZONE_TICK=.5,ZONE_MAX=20,ZONE_PER_OWNER=4;
const GOLEM_LIFE=5,GOLEM_REUSE_DELAY=3,GOLEM_MAX_PER_OWNER=4,GOLEM_SPEED=55,GOLEM_REACH=22,GOLEM_TICK=1;
// 敵がゴーレムに気づく距離（ごく近いときだけ狙われる）。ゴーレムの体力は、呼び出した人の体力の50%
const GOLEM_SIGHT=96;
// 範囲魔法：狙った位置に陣を張る。陣の中の敵へ、一定間隔でダメージを与え続ける
function castZone(R,a,p,damage){
  a.gunAngle=Math.atan2(p.y-(a.y-15),p.x-a.x);a.flash=.145;
  const zones=(R.zones??=[]);
  // 出る数：アップグレード前は1つ。武器を重ねる（進化版も含む）たびに1つずつ増える（最大ZONE_PER_OWNER個）
  const picks=(R.weaponLevels?.[a.owner]?.[a.c.wpn]??0)+(R.weaponLevels?.[a.owner]?.[a.c.wpn+'+']??0);
  const count=Math.min(ZONE_PER_OWNER,1+picks);
  const mine=zones.filter(z=>z.owner===a.owner);
  while(mine.length>=count){const old=mine.shift();zones.splice(zones.indexOf(old),1);}
  zones.push({x:p.x,y:p.y,r:ZONE_RADIUS*(stOf(R,a.owner).areaMul??1),life:ZONE_LIFE*(stOf(R,a.owner).durMul??1),tick:0,dmg:damage*.5,element:a.c.element,owner:a.owner});
  if(zones.length>ZONE_MAX)zones.shift();
  pop(p.x,p.y-ZONE_RADIUS*.6,'範囲','#c9b6f2');
  soundEvent(R,'ZONE',a.owner);
}
function updateZones(R,dt){
  if(!R.zones?.length)return;
  for(const z of R.zones){
    z.life-=dt;z.tick-=dt;
    if(z.tick>0)continue;
    z.tick=ZONE_TICK;
    for(const e of R.enemies)if(e.hp>0&&e.y>=-e.r&&Math.hypot(e.x-z.x,e.y-z.y)<=z.r+(e.r||0))damageEnemy(e,z.dmg,z.element);
  }
  R.zones=R.zones.filter(z=>z.life>0);
}
// 召喚魔法：小さなゴーレムを呼び出す。ゴーレムは一定時間、一番近い敵へ向かって殴る
function castSummon(R,a,p,damage){
  // 出してから（基本の効果時間＋GOLEM_REUSE_DELAY）秒たつまで、次は出せない。効果時間延長Lv3なら、効果時間のほうが長くなり、常にいる状態になる
  if((R.summonCd?.[a.owner]??0)>0)return;
  (R.summonCd??={})[a.owner]=GOLEM_LIFE+GOLEM_REUSE_DELAY;
  a.gunAngle=Math.atan2(p.y-(a.y-15),p.x-a.x);a.flash=.145;
  const golems=(R.golems??=[]);
  // 出る数：アップグレード前は1体。武器を重ねる（進化版も含む）たびに1体ずつ増える（最大GOLEM_MAX_PER_OWNER体）
  const picks=(R.weaponLevels?.[a.owner]?.[a.c.wpn]??0)+(R.weaponLevels?.[a.owner]?.[a.c.wpn+'+']??0);
  const count=Math.min(GOLEM_MAX_PER_OWNER,1+picks);
  const mine=golems.filter(g=>g.owner===a.owner);
  while(mine.length>=count){const old=mine.shift();golems.splice(golems.indexOf(old),1);}
  // ゴーレムの体力は呼び出した人の最大HPの50%、攻撃力は100%
  const hp=Math.max(1,Math.round(a.maxHp*.5));
  golems.push({x:clamp(p.x,18,WW()-18),y:clamp(p.y,18,WH()-13),life:GOLEM_LIFE*(stOf(R,a.owner).durMul??1),hp,maxHp:hp,golem:true,tick:0,dmg:damage,element:a.c.element,owner:a.owner});
  pop(p.x,p.y-20,'召喚','#f5d58a');
  soundEvent(R,'SUMMON',a.owner);
}
function updateGolems(R,dt){
  R.summonCd??={};
  for(const k of Object.keys(R.summonCd))R.summonCd[k]=Math.max(0,R.summonCd[k]-dt);
  if(!R.golems?.length)return;
  for(const g of R.golems){
    if(g.hp<=0)continue;
    streetUnstick(g);
    g.life-=dt;g.tick-=dt;
    const target=nearest(R.enemies.filter(e=>e.hp>0&&e.y>=-e.r),g.x,g.y);
    if(!target)continue;
    const d=Math.hypot(target.x-g.x,target.y-g.y);
    if(d>GOLEM_REACH){
      const step=Math.min(d-GOLEM_REACH,GOLEM_SPEED*dt);
      const p=streetWaypoint(g,target.x,target.y),distance=Math.hypot(p.x-g.x,p.y-g.y)||1;
      streetMove(g,g.x+(p.x-g.x)/distance*step,g.y+(p.y-g.y)/distance*step);
    }else if(g.tick<=0){
      g.tick=GOLEM_TICK;
      const used=damageEnemy(target,g.dmg,g.element);
      if(used)pop(target.x,target.y-target.r,String(Math.ceil(used)),'#f5d58a');
    }
  }
  R.golems=R.golems.filter(g=>g.life>0&&g.hp>0);
}
// ゴーレムの体力：敵の攻撃を受けると減る。0になったら消える
function damageGolem(g,dmg){
  if(g.hp<=0)return;
  g.hp=Math.max(0,g.hp-dmg);
  pop(g.x,g.y-30,'-'+Math.ceil(dmg),'#ff8080');
}
// 敵の攻撃先がゴーレムなら、ゴーレムの体力を減らす
function hurtTarget(t,dmg,element){
  if(t.golem)damageGolem(t,dmg);else damageUnit(t,dmg,element);
}
// 追加武器：レベルアップで得る。1人6個／2人4個／3人3個／4人2個まで（人数で上限が変わる）。
const EXTRA_WEAPONS={
  DAGGER:{interval:1.4,dmg:8,fire:(R,a,t,d)=>{for(const g of [-.18,0,.18])bulletAt(R,a,t.x,t.y,{damage:d,range:500,angle:g,skill:true});}},
  SG:{interval:1.1,dmg:5,fire:(R,a,t,d)=>{for(const g of [-.14,-.07,0,.07,.14])bulletAt(R,a,t.x,t.y,{damage:d,range:230,angle:g,skill:true});}},
  // ロケットランチャー：追尾しない。狙った場所へ撃ち、着弾点の周りに爆発ダメージ。撃つ間隔は長い
  MISSILE:{interval:3.2,dmg:14,fire:(R,a,t,d)=>{bulletAt(R,a,t.x,t.y,{damage:d,range:420,skill:true,blast:true});}},
  // 範囲魔法・召喚魔法を追加武器として持つ場合（味方全員が使う）
  ZONE:{interval:1/WEAPONS.ZONE.rate,dmg:WEAPONS.ZONE.dmg,fire:(R,a,t,d)=>castZone(R,a,t,d)},
  SUMMON:{interval:1/WEAPONS.SUMMON.rate,dmg:WEAPONS.SUMMON.dmg,fire:(R,a,t,d)=>castSummon(R,a,t,d)},
  AR:{interval:1/WEAPONS.AR.rate,dmg:WEAPONS.AR.dmg,fire:(R,a,t,d)=>{bulletAt(R,a,t.x,t.y,{damage:d,range:WEAPONS.AR.range,skill:true});}},
  SR:{interval:1/WEAPONS.SR.rate,dmg:WEAPONS.SR.dmg,fire:(R,a,t,d)=>{bulletAt(R,a,t.x,t.y,{damage:d,range:WEAPONS.SR.range,skill:true,pierce:true});}},
  BLADE:{interval:0.9,dmg:WEAPONS.BLADE.dmg,fire:(R,a,t,d)=>{bladeSwing(R,a,a.moveAng??Math.atan2(t.y-a.y,t.x-a.x),73,d*1.5,Math.PI*3/16);}}
};
function weaponCap(R){
  const n=R.online?Math.max(1,N.activeSlots().length):1;
  return {1:6,2:4,3:3,4:2}[n]??2;
}
// そのプレイヤーの味方が最初から持っている武器（キャラの武器）。
function baseWeaponIdsOf(R,slot){
  return [...new Set((R.allies??[]).filter(a=>a.owner===slot&&a.c?.wpn).map(a=>a.c.wpn))];
}
// 持っている武器の数。最初から持つ武器も、カードを持ってスタートしているので枠に数える。
function newWeaponCount(R,slot){
  const base=baseWeaponIdsOf(R,slot);
  const held=Object.keys(R.weaponLevels?.[slot]??{}).filter(id=>!id.endsWith('+'));
  return new Set([...base,...held]).size;
}
function weaponAvailableFor(R,id,slot){
  // 魔法（MAGIC）を最初から持つキャラの味方は、魔法カード（MISSILE）を出さない
  if(id==='MISSILE'&&baseWeaponIdsOf(R,slot).includes('MAGIC'))return false;
  const mine=R.weaponLevels?.[slot]??{};
  if(mine[id])return true;
  // 枠に空きがあるときだけ、持っていない武器（最初から持つ武器を含む）のカードを出す
  return newWeaponCount(R,slot)<weaponCap(R);
}
// 武器カードは、選ぶ全員がまだ持てる武器だけ出す。
function weaponAvailable(R,id){
  return (R.cardPending?.length?R.cardPending:[0]).every(s=>weaponAvailableFor(R,id,s));
}
function addWeapon(R,slot,id){
  const mine=(R.weaponLevels[slot]??={});
  mine[id]=(mine[id]??0)+1;
}
// ---- 武器の進化（ヴァンパイアサバイバー風）----
// 武器カードがLv最大で、相性のよい強化カードもLv最大になると、進化の選択肢が出る。
// 進化すると、その武器は「進化版」（武器名＋'+'）に置き変わり、攻撃力が上がって間隔が短くなる。
const WEAPON_EVOLUTIONS=[
  {weapon:'DAGGER',partner:'rate',name:'連刃ダガー'},
  {weapon:'SG',partner:'area',name:'広域散弾'},
  {weapon:'MISSILE',partner:'atk',name:'大型魔法'},
  {weapon:'ZONE',partner:'range',name:'広域結界陣'},
  {weapon:'SUMMON',partner:'atk',name:'大型ゴーレム'},
  {weapon:'AR',partner:'range',name:'長射程アサルト'},
  {weapon:'SR',partner:'atk',name:'二連スナイパー',desc:'一度に2発撃つ。攻撃力アップ・攻撃間隔短縮'},
  {weapon:'BLADE',partner:'hp',name:'鉄壁の訓練刀'}
];
const EVOLVED_DMG_MUL=1.8,EVOLVED_RATE_MUL=1.5,EVOLVE_PICK_BASE=-10;
WEAPON_EVOLUTIONS.forEach(e=>{
  const base=EXTRA_WEAPONS[e.weapon];
  if(base)EXTRA_WEAPONS[e.weapon+'+']={...base,name:e.name,dmg:Math.round(base.dmg*EVOLVED_DMG_MUL),interval:base.interval/EVOLVED_RATE_MUL};
});
// 二連スナイパー（進化版のスナイパー）：一度に2発撃つ。2発とも貫通する
EXTRA_WEAPONS['SR+'].fire=(R,a,t,d)=>{for(const dx of [-8,8])bulletAt(R,a,t.x+dx,t.y,{damage:d,range:WEAPONS.SR.range,skill:true,pierce:true});};
// 進化の選択肢のid（-10, -11, …）。強化カードや固有カードの番号とぶつからない負の数。
const isEvolvePick=id=>Number.isInteger(id)&&id<=EVOLVE_PICK_BASE&&EVOLVE_PICK_BASE-id<WEAPON_EVOLUTIONS.length;
// 相性のよい強化と武器が両方Lv最大で、まだ進化していなければ進化できる。
function canEvolve(R,slot,k){
  const e=WEAPON_EVOLUTIONS[k],mine=R.weaponLevels?.[slot]??{};
  if(!e||!EXTRA_WEAPONS[e.weapon]||mine[e.weapon+'+'])return false;
  const wi=CARDS.findIndex(c=>c.weapon===e.weapon),pi=CARDS.findIndex(c=>c.icon===e.partner);
  const levels=R.cardLevelsBy?.[slot]??{};
  return (mine[e.weapon]??0)>=UPGRADE_MAX_LEVEL&&(levels[wi]??0)>=UPGRADE_MAX_LEVEL&&(levels[pi]??0)>=UPGRADE_MAX_LEVEL;
}
function evolutionCardOf(k){
  const e=WEAPON_EVOLUTIONS[k];
  return {evolve:true,icon:e.weapon,t:'進化：'+e.name,d:e.desc??`${(WEAPONS[e.weapon]??EXTRA_WEAPONS[e.weapon])?.name??e.name}が進化する。攻撃力アップ・攻撃間隔短縮`};
}
function evolveWeapon(R,slot,k){
  const e=WEAPON_EVOLUTIONS[k],mine=(R.weaponLevels[slot]??={});
  if(!mine[e.weapon])return;
  mine[e.weapon+'+']=mine[e.weapon];delete mine[e.weapon];
}
// 武器は、取った本人の味方だけが撃つ。
function tickExtraWeapons(R,dt){
  if(R.paused||R.over)return;
  for(const [slotKey,mine] of Object.entries(R.weaponLevels??{})){
    const slot=Number(slotKey);
    for(const [id,lv] of Object.entries(mine)){
      const w=EXTRA_WEAPONS[id];
      if(!w||lv<=0)continue;
      const key=slot+':'+id;
      R.weaponCd[key]=(R.weaponCd[key]??0)-dt;
      if(R.weaponCd[key]>0)continue;
      R.weaponCd[key]=w.interval/(1+.15*(lv-1));
      const targets=R.enemies.filter(e=>e.hp>0);
      if(!targets.length)continue;
      const dmg=w.dmg*stOf(R,slot).dmgMul*(1+.35*(lv-1));
      for(const ally of R.allies){
        if(ally.owner!==slot||ally.hp<=0||ally.dead)continue;
        shotStyleTag=id;
        // スナイパーは、射程内で一番体力が多い敵を狙う（射程内に敵がいないときは一番近い敵）
        let tgt=null;
        if(id==='SR'||id==='SR+'){
          const inR=targets.filter(e=>Math.hypot(e.x-ally.x,e.y-ally.y)<=WEAPONS.SR.range);
          if(inR.length)tgt=inR.reduce((best,e)=>(e.hp>best.hp?e:best));
        }
        tgt??=nearest(targets,ally.x,ally.y);
        try{w.fire(R,ally,tgt,dmg);}finally{shotStyleTag=null;}
      }
    }
  }
}
// 戦闘不能の味方の復帰。倒れた味方と5秒重なっている生きた味方がいると、HP半分で立ち上がる（マルチプレイでも同じ）
const REVIVE_HOLD_SECONDS=5,REVIVE_HP_RATIO=.5,REVIVE_OVERLAP_DIST=36;
function updateRevive(R,dt){
  for(const d of R.allies){
    if(!d.dead)continue;
    const helped=R.allies.some(h=>h!==d&&!h.dead&&h.hp>0&&Math.hypot(h.x-d.x,h.y-d.y)<REVIVE_OVERLAP_DIST);
    d.reviveT=helped?(d.reviveT??0)+dt:0;
    if(d.reviveT>=REVIVE_HOLD_SECONDS){
      d.dead=false;d.hp=Math.max(1,d.maxHp*REVIVE_HP_RATIO);d.reviveT=0;
      pop(d.x,d.y-42,'復帰','#9fe8a0');
    }
  }
}
// ---- 設備：電撃銃・バリア（研究で解放）。ステージの facilities に書かれた設備だけが動く ----
const ELECTRIC_GUN={cd:1.4,range:260,dmg:12,slow:1.5,zapLife:.18};
const BARRIER_TUNE={cd:30,life:8,hp:40,w:92,h:12};
function electricGunPos(){const c=BASE_CENTER();return{x:c.x,y:c.y-BASE_R-10};}
// 初期設備：迎撃砲（学園の左）と迎撃銃（学園の右）。どの任務でも最初から撃つ。
// 迎撃砲は爆発する弾（魔法と同じ爆発）で、地上の敵だけを狙う。迎撃銃は弱い弾を3発ばら撒き、飛行敵も狙える。
const CANNON_TUNE={cd:2.4,range:300,speed:520,dmg:30,blastR:62};
const GUN_TUNE={cd:.45,range:280,speed:700,dmg:4,spread:.2,pellets:3};
function cannonPos(){const c=BASE_CENTER();return{x:c.x-BASE_R-16,y:c.y+6};}
function gunPos(){const c=BASE_CENTER();return{x:c.x+BASE_R+16,y:c.y+6};}
// 設備の弾を1発出す（プレイヤーの弾と同じ配列に入れて、当たり判定と描画を共有する）
function fireFacilityShot(R,from,ang,speed,range,extra){
  R.bullets.push({x:from.x,y:from.y,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed,hit:new Set(),
    life:range/speed,owner:null,pierce:false,skill:true,radius:3,blast:false,element:null,style:'FACILITY_GUN',...extra});
}
function updateInitialFacilities(R,dt){
  R.cannonCd=(R.cannonCd??0)-dt;
  R.gunCd=(R.gunCd??0)-dt;
  const cp=cannonPos(),gp=gunPos();
  const ground=e=>e.hp>0&&!e.flying&&e.y>=-e.r;
  if(R.cannonCd<=0){
    const tgt=nearest(R.enemies.filter(e=>ground(e)&&Math.hypot(e.x-cp.x,e.y-cp.y)<=CANNON_TUNE.range),cp.x,cp.y);
    if(tgt){
      R.cannonCd=CANNON_TUNE.cd;
      const ang=Math.atan2(tgt.y-cp.y,tgt.x-cp.x);
      fireFacilityShot(R,cp,ang,CANNON_TUNE.speed,CANNON_TUNE.range,{dmg:CANNON_TUNE.dmg,blast:true,blastR:CANNON_TUNE.blastR,radius:5,style:'FACILITY_CANNON',target:tgt});
    }
  }
  if(R.gunCd<=0){
    const tgt=nearest(R.enemies.filter(e=>e.hp>0&&e.y>=-e.r&&Math.hypot(e.x-gp.x,e.y-gp.y)<=GUN_TUNE.range),gp.x,gp.y);
    if(tgt){
      R.gunCd=GUN_TUNE.cd;
      const base=Math.atan2(tgt.y-gp.y,tgt.x-gp.x);
      for(let i=0;i<GUN_TUNE.pellets;i++){
        const off=(i-(GUN_TUNE.pellets-1)/2)*GUN_TUNE.spread;
        fireFacilityShot(R,gp,base+off,GUN_TUNE.speed,GUN_TUNE.range,{dmg:GUN_TUNE.dmg,style:'FACILITY_GUN'});
      }
    }
  }
}
function updateFacilities(R,dt){
  R.facilities??=new Set(R.stage?.facilities??[]);
  R.zaps=(R.zaps??[]).filter(z=>(z.t-=dt)>0);
  updateInitialFacilities(R,dt);
  if(R.facilities.has('electric')){
    R.electricCd=(R.electricCd??0)-dt;
    const g=electricGunPos();
    if(R.electricCd<=0){
      const tgt=nearest(R.enemies.filter(e=>e.hp>0&&!e.flying&&e.y>=-e.r&&Math.hypot(e.x-g.x,e.y-g.y)<=ELECTRIC_GUN.range),g.x,g.y);
      if(tgt){
        R.electricCd=ELECTRIC_GUN.cd;
        damageEnemy(tgt,ELECTRIC_GUN.dmg,null);
        tgt.slow=Math.max(tgt.slow||0,ELECTRIC_GUN.slow);
        R.zaps.push({x1:g.x,y1:g.y,x2:tgt.x,y2:tgt.y,t:ELECTRIC_GUN.zapLife});
      }
    }
  }
  if(R.facilities.has('barrier')){
    R.barrierCd=(R.barrierCd??0)-dt;
    const active=R.cover.some(w=>w.barrier&&w.hp>0&&w.t>0);
    if(R.barrierCd<=0&&!active){
      R.barrierCd=BARRIER_TUNE.cd;
      const c=BASE_CENTER(),tgt=nearest(R.enemies.filter(e=>e.hp>0),c.x,c.y);
      const ang=tgt?Math.atan2(tgt.y-c.y,tgt.x-c.x):-Math.PI/2;
      R.cover.push({x:c.x+Math.cos(ang)*(BASE_R+40),y:c.y+Math.sin(ang)*(BASE_R+40),w:BARRIER_TUNE.w,h:BARRIER_TUNE.h,hp:BARRIER_TUNE.hp,max:BARRIER_TUNE.hp,temp:true,t:BARRIER_TUNE.life,owner:null,barrier:true});
    }
  }
}
// 飛行敵の絵（モンスター51〜54：鳥）。飛行敵は迎撃砲と電撃銃では狙えない
const FLYING_MON_IDS=[51,52,53,54];
const EARLY_PHASE_SECONDS=20,EARLY_PHASE_DENSITY=.5;
// 迎撃（通常）の敵の波：約30秒ごとに多い時と少ない時を繰り返す。最大は今の2倍。フェーズが進むほど増える。
const WAVE_PERIOD=30,WAVE_MIN=.25,WAVE_MAX=2;
function waveMulAt(R){
  const wave=WAVE_MIN+(WAVE_MAX-WAVE_MIN)*(.5-.5*Math.cos(Math.PI*2*R.t/WAVE_PERIOD));
  return wave*Math.min(1,.5+.15*(R.phase-1));
}
// 敵の降りてくる速さ（全体の体感を落ち着かせる倍率）
const ENEMY_SPEED_MUL=.34;
// ボスの移動速度の倍率（通常の敵と同じく半分）
const BOSS_SPEED_MUL=.5;
// 敵の体力の全体倍率（苦戦するくらいの強さ）。1.0で従来どおり
const ENEMY_HP_MUL=1.2;
// 特殊任務（救出・探索・防衛）の判定。目的地には味方が MISSION_REACH 以内に入ると到着。
const MISSION_REACH=46;
const ROAM_ENEMY_MUL=2; // 探索・救出は敵の数を増やす（遠くで消える分を補う。仮）
const ROAM_DESPAWN_R=1100; // 探索・救出で、生きている味方からこれ以上離れた敵は消える（仮）
const ROAM_SPAWN_R=460; // 探索・救出で、敵が味方のまわりから湧く距離（画面の外）
function roamMission(){const m=typeof run!=='undefined'&&run?missionObjective(run.stage):null;return !!m&&m.kind!=='defend';}
// 探索・救出の敵の湧き位置：生きている味方の中心
function roamSpawnCenter(R){
  const a=R.allies.filter(x=>x.hp>0);
  if(!a.length)return BASE_CENTER();
  return{x:a.reduce((s,x)=>s+x.x,0)/a.length,y:a.reduce((s,x)=>s+x.y,0)/a.length};
}
function missionTarget(m){const c=BASE_CENTER();return m.at?{x:c.x+m.at[0],y:c.y+m.at[1]}:null;}
function rescueTargets(m){const p=missionTarget(m);return p?(m.rescueOffsets??[]).map(([x,y])=>({x:p.x+x,y:p.y+y})):[];}
function rescueExit(m){const p=missionTarget(m);return {x:p.x+m.exitOffset[0],y:p.y+m.exitOffset[1]};}
function rescueCount(R){const m=missionObjective(R.stage);return (m?.rescueOffsets??[]).filter((_,i)=>(R.rescueMask??0)&(1<<i)).length;}
function missionGuide(R,a){
  const m=missionObjective(R.stage);if(!m)return null;
  if(m.kind!=='rescue')return missionTarget(m);
  const left=rescueTargets(m).filter((_,i)=>!((R.rescueMask??0)&(1<<i)));
  return left.length?(nearest(left,a?.x??BASE_CENTER().x,a?.y??BASE_CENTER().y)):rescueExit(m);
}
function missionText(R,m){
  const left=Math.max(0,Math.ceil(m.limit-(R.missionT||0)));
  const name={rescue:'救出',explore:'探索',defend:'防衛'}[m.kind];
  if(m.kind==='defend')return `${name} 残り${left}秒｜侵入 ${R.breachCount}/${m.maxBreach}`;
  const me=manualUnit(R,mySlot()),goal=missionGuide(R,me);
  const dist=goal&&me?`｜あと${Math.max(0,Math.round(Math.hypot(goal.x-me.x,goal.y-me.y)/10))}m`:'';
  return `${name} 残り${left}秒｜${m.kind==='rescue'?'救助 '+rescueCount(R)+'/'+m.rescueOffsets.length+'人（1人以上で撤収可）':'目的地へ・星目標'+m.starLimit+'秒'}${dist}`;
}
function failMission(R,reason){
  if(R.over)return;
  const c=BASE_CENTER();
  pop(c.x,c.y-BASE_R-24,reason,'#ff8080');
  gameOver();
}
function checkMission(R,dt){
  const m=missionObjective(R.stage);
  if(!m||R.over)return;
  // 任務の経過時間（フェーズはカード選びのたびにリセットされるので、別に数える）
  if(!R.paused)R.missionT=(R.missionT||0)+dt;
  if(R.paused)return;
  if((R.missionT||0)>=m.limit){
    if(m.kind==='defend'&&R.breachCount<=m.maxBreach)finishMission();else failMission(R,'時間切れ');
    return;
  }
  if(m.kind==='rescue'){
    for(const [i,p] of rescueTargets(m).entries())if(R.allies.some(a=>a.hp>0&&Math.hypot(a.x-p.x,a.y-p.y)<=MISSION_REACH)){
      if(!((R.rescueMask??0)&(1<<i)))pop(p.x,p.y-35,'救助完了','#9fe8a0');
      R.rescueMask=(R.rescueMask??0)|(1<<i);
    }
    const exit=rescueExit(m);
    if(rescueCount(R)>0&&R.allies.some(a=>a.hp>0&&Math.hypot(a.x-exit.x,a.y-exit.y)<=MISSION_REACH))finishMission();
    return;
  }
  if(m.kind==='defend'&&R.breachCount>m.maxBreach){failMission(R,'防衛線を越えられた');return;}
  const target=missionTarget(m);
  if(target&&m.kind!=='defend'&&R.allies.some(a=>a.hp>0&&Math.hypot(a.x-target.x,a.y-target.y)<=MISSION_REACH)){
    finishMission();return;
  }
}

function update(dt){
  const R=run;
  R.t+=dt;
  if(!R.paused&&!R.bossStarted)R.phaseT+=dt;
  tickBlastImpacts(R,dt);
  tickExtraWeapons(R,dt);
  if(!R.paused&&!R.over){updateZones(R,dt);updateGolems(R,dt);}
  if(R.slashes)R.slashes=R.slashes.filter(s=>(s.t-=dt)>0);
  R.cover=R.cover.filter(w=>!w.temp||((w.t-=dt)>0&&w.hp>0));
  for(let i=0;i<COOP_SLOTS;i++){const f=R.aim[i];if(f&&(f.t-=dt)<=0)R.aim[i]=null;}
  const chapter=campaignChapter(R.stage);
  R.spawnCd-=dt;
  if(R.spawnCd<=0&&!R.bossStarted&&R.phaseT<phaseSecondsOf(R.stage)){
    // フェーズの始めの数秒は敵を少なめに出す（落ち着いて立ち上がれるように）
    const early=R.phaseT<EARLY_PHASE_SECONDS?EARLY_PHASE_DENSITY:1;
    const n=Math.max(1,Math.round(waveBurst(R.phase)*ENEMY_DENSITY*early*(roamMission()?ROAM_ENEMY_MUL:waveMulAt(R)))),step=R.phase-1,late=Math.max(0,R.phase-5);
    const stage=R.challenge?CHALLENGE_FIELD:R.stage??FREE_FIELD,groupSize=R.online?Math.max(1,N.activeSlots().length):1;
    R.spawnCd=waveInterval(stage,R.phase,groupSize);
    const tankShare=stage.tank+late*(R.challenge ? .022 : .009);
    const sc=(1+(R.challenge ? .19 : .13)*step)*(1+.025*late)*stage.hp*(1+.13*(groupSize-1));
    const roam=roamMission();
    const c0=roam?roamSpawnCenter(R):BASE_CENTER(),ringR=roam?ROAM_SPAWN_R:Math.min(WW(),WH())/2-6;
    for(let i=0;i<n;i++){
      const r=rnd(),type=r<tankShare?'tank':r<tankShare+stage.fast?'fast':'normal';
      const T={normal:{hp:10,v:45,r:12,dmg:3,iv:1.4},fast:{hp:6,v:90,r:9,dmg:2,iv:1.0},tank:{hp:40,v:28,r:18,dmg:6,iv:2.2}}[type];
      const element=rollEnemyElement(R.stage);
      const skin=chapter?.skins?.[type],factor=skin==='shellGuard'?1.12:1;
      const ang=rnd()*Math.PI*2,x=c0.x+Math.cos(ang)*ringR,ry=c0.y+Math.sin(ang)*ringR;
      const flying=!!stage.flyers&&rnd()<stage.flyers;const mon=flying?FLYING_MON_IDS[Math.floor(rnd()*FLYING_MON_IDS.length)]:pickMonster(R,type),beh=monsterBehavior(mon);
      const hpMul=(beh?.hpMul??1)*monsterStat(mon,'hpMul'),spdMul=monsterStat(mon,'spdMul'),atkMul=monsterStat(mon,'atkMul');
      R.enemies.push({type,element,mon,flying,x,y:ry,vy:((T.v+Math.min(23,step*2.6))*ENEMY_SPEED_MUL-(skin==='shellGuard'?5:0))*spdMul,hp:T.hp*sc*factor*hpMul*ENEMY_HP_MUL,max:T.hp*sc*factor*hpMul*ENEMY_HP_MUL,r:T.r,dmg:T.dmg*(1+late*(R.challenge ? .10 : .04))*(stage.dmg??1)*atkMul,iv:T.iv*(beh?.ivMul??1)*monsterStat(mon,'ivMul'),atk:.3,ph:rnd()*6,engaged:false});
    }
    R.spawned+=n;
  }

  // キャラ同士の押し合いは行わない。操作中の1体だけスワイプを優先する。
  const alive=R.allies.filter(a=>a.hp>0);
  const selected=R.controlled.map((_,slot)=>manualUnit(R,slot));
  selected.forEach((a,slot)=>{if(a&&R.controlled[slot]!==a.idx){R.controlled[slot]=a.idx;R.moves[slot]=null;R.aim[slot]=null;}});
  const manual=selected.map((a,slot)=>R.autoMove[slot]?null:a);
  for(const a of alive){
    a.flash=Math.max(0,a.flash-dt);
    a.skillCd=a.skillCd-dt>1e-7?a.skillCd-dt:0;
    a.guard=Math.max(0,a.guard-dt);if(a.guard===0)a.guardMul=1;
    a.boost=Math.max(0,a.boost-dt);if(a.boost===0)a.boostMul=1;
    streetUnstick(a);
    const x0=a.x,y0=a.y;
    if(manual[a.owner]===a){
      const p=R.moves[a.owner];
      if(p){
        const elapsed=Math.min(dt,Math.max(0,p.t)),speed=MOVE_SPEED*trait(a,'speed');
        a.x=clamp(a.x+p.dx*speed*elapsed,18,WW()-18);a.y=clamp(a.y+p.dy*speed*elapsed,18,WH()-13);
        p.t-=dt;if(p.t<=0)R.moves[a.owner]=null;
      }
    }
    else moveAlly(a,dt,alive,R);
    const desiredX=a.x,desiredY=a.y;a.x=x0;a.y=y0;streetMove(a,desiredX,desiredY);
    const dx=a.x-x0,dy=a.y-y0;
    // 動いた向きを覚えておく（訓練刀は、動いている方向へ斬る）
    if(Math.hypot(dx,dy)>.05)a.moveAng=Math.atan2(dy,dx);
    a.vertical=Math.abs(dy)>Math.max(.01,Math.abs(dx)*.55)?Math.sign(dy):0;
  }

  const roamNow=roamMission();
  for(const e of R.enemies){
    e.slow=Math.max(0,(e.slow||0)-dt);e.mark=Math.max(0,(e.mark||0)-dt);
    if(e.hp<=0)continue;
    // 探索・救出：味方から遠く離れた敵は消える（倒した扱いにはしない）
    if(roamNow&&!e.boss&&!e.breached&&alive.length&&Math.min(...alive.map(a=>Math.hypot(a.x-e.x,a.y-e.y)))>ROAM_DESPAWN_R){e.vanish=true;continue;}
    if(!e.flying)streetUnstick(e,e.r);
    if(e.boss){const x=e.x,y=e.y;updateChapterBoss(R,e,alive,dt);const nx=e.x,ny=e.y;e.x=x;e.y=y;streetMove(e,nx,ny,e.r);continue;}
    const gliding=chapter?.skins?.[e.type]==='gliderMoth'||R.stage?.enemyArt==='paper-kite'&&e.type==='fast';
    const beh=monsterBehavior(e.mon);
    const mv=movePatternOf(e.mon);
    // 跳躍：止まって、跳んでいる間だけ進む（横の揺れはさせない）
    const leap=mv.leap;
    const leapPhase=leap?((R.t+e.ph)%leap.period+leap.period)%leap.period:0;
    const leapMul=leap?(leapPhase<leap.period*leap.air?1/leap.air:0):1;
    // 敵はゆらゆら揺れず、まっすぐジワジワ近づく（紙の凧だけ従来どおり揺れる）
    if(gliding&&(e.coverLane==null||e.coverPassed))e.x=clamp(e.x+Math.sin(R.t*3.3+e.ph)*83*dt,10,WW()-10);
    const golemEng=nearest(R.golems.filter(g=>g.hp>0&&Math.hypot(g.x-e.x,g.y-e.y)<=GOLEM_SIGHT),e.x,e.y);
    const eng=golemEng??nearest(alive.filter(a=>a.hp>0&&Math.hypot(a.x-e.x,a.y-e.y)<ENGAGE),e.x,e.y);
    const dashing=e.dash>0;e.dash=Math.max(0,(e.dash||0)-dt);
    // 通常は学園へ向かう。探索・救出では近くの味方へ向かう（学園の突破判定は行わない）
    const c=BASE_CENTER(),goal=roamNow?(nearest(alive.filter(a=>a.hp>0),e.x,e.y)??c):c,toX=goal.x-e.x,toY=goal.y-e.y,toD=Math.hypot(toX,toY)||1;
    const step=e.vy*dt*(eng?.45:1)*(e.slow>0?.4:1)*(dashing?(beh?.dash??1):1)*(mv.speed??1)*leapMul;
    e.engaged=!!eng;
    e.atk-=dt;
    // 弾を撃つのは遠距離の敵（一部）だけ。それ以外の敵は、ぶつかった味方に直接ダメージを与える。
    const ranged=monsterIsRanged(e.mon);
    const holding=!ranged&&!!eng&&Math.hypot(eng.x-e.x,eng.y-e.y)<=e.r+12;
    if(holding&&e.atk<=0){
      e.atk=e.iv;
      hurtTarget(eng,e.dmg,e.element);
      soundEvent(R,'hit');
    }
    if(ranged&&eng&&e.atk<=0){
      e.atk=e.iv;
      const dx=eng.x-e.x,dy=eng.y-5-e.y,len=Math.hypot(dx,dy)||1,base=Math.atan2(dy,dx);
      if(beh?.dash)e.dash=.7;
      const spread=beh?.spread??[0],dmg=e.dmg*(beh?.shotMul??1);
      for(const off of spread){
        const a=base+off;
        R.enemyShots.push({x:e.x,y:e.y,vx:Math.cos(a)*230,vy:Math.sin(a)*230,dmg,element:e.element,life:2,homing:!!beh?.homing});
      }
      soundEvent(R,'enemy');
    }
    // 学園へ向かって進む。ぶつかっている間や、学園の縁に着いた後はその場に留まる。
    if(!e.breached&&toD>(roamNow?e.r+12:BASE_R)&&!holding){
      if(e.flying){e.x+=toX/toD*step;e.y+=toY/toD*step;}
      else {const p=streetWaypoint(e,goal.x,goal.y,e.r),d=Math.hypot(p.x-e.x,p.y-e.y)||1,k=Math.min(1,step/d);streetMove(e,e.x+(p.x-e.x)*k,e.y+(p.y-e.y)*k,e.r);}
    }
    if(!roamNow&&!e.breached&&Math.hypot(c.x-e.x,c.y-e.y)<=BASE_R){
      // 学園の縁に着いた＝突破。突破ダメージは一度だけ。
      e.breached=true;R.breachCount++;
      // 遮蔽物をなくしたので突破は増える。1回あたりのダメージは5→3に下げた
      for(const a of alive)damageUnit(a,3,e.element);
      pop(e.x,e.y-20,'防衛線突破','#ff8080');
    }
  }
  advanceEnemyBullets(R,dt);

  const pending=incomingDamage(R.enemies,R.bullets);
  for(const a of alive){
    if(a.hp<=0)continue;
    const w=weaponOf(a.c),direct=manual[a.owner]===a;
    if(a.c.wpn==='BLADE'){updateBlade(a,R,direct?R.aim[a.owner]:null,dt);continue;}
    a.fireCd-=dt;
    const range=unitRange(a,R),aim=direct?R.aim[a.owner]:null;
    if(aim)a.gunAngle=Math.atan2(aim.y-(a.y-15),aim.x-a.x);
    if(a.fireCd>0)continue;
    const damage=baseAttack(a.c,a.level,a.promoted,a.studentLevel)*trait(a,'dmg')*stOf(R,a.owner).dmgMul;
    const targets=aim?[]:R.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-a.x,e.y-a.y)<=range);
    // 手動入力がない間だけ、操作キャラは最寄りの射程内の敵に射撃する。
    const target=aim?null:direct?nearest(targets,a.x,a.y):pickTarget(a.c.wpn,targets,a.x,range,damage,pending,a.y,a.c.element);
    if(!target&&!aim){a.fireCd=.05;continue;}
    const p=target||aim;
    a.fireCd=1/(w.rate*1.5*stOf(R,a.owner).rateMul*trait(a,'rate')*(a.boost>0?a.boostMul:1));
    if(a.c.wpn==='ZONE')castZone(R,a,p,damage);
    else if(a.c.wpn==='SUMMON')castSummon(R,a,p,damage);
    else{
      bulletAt(R,a,p.x,p.y,{target,damage,range,pierce:a.c.wpn==='SR',blast:a.c.wpn==='MAGIC'});
      if(target)pending.set(target,(pending.get(target)||0)+enemyDamageAmount(target,damage,a.c.element));
    }
    if(aim){aim.spent=true;if(!aim.held)R.aim[a.owner]=null;}
  }
  // CPU援軍、またはスキルAUTOにしたプレイヤーの隊員だけが自動発動する。
  for(const a of alive)if(a.hp>0&&a.skillCd===0&&(a.owner===CPU_OWNER||R.autoSkill[a.owner])){
    const kind=a.c.active.kind;
    if(kind==='quickHeal'&&a.hp>a.maxHp*.65)continue;
    if((kind==='guard'||kind==='nearGuard'||kind==='barrier')&&!R.enemyShots.length)continue;
    if(['boost','teamboost','pierce','pierceWide','triple','fan','mark','burst','slow'].includes(kind)&&!R.enemies.some(e=>e.hp>0&&Math.hypot(e.x-a.x,e.y-a.y)<unitRange(a,R)))continue;
    triggerSkill(R,a,null);
  }
  advancePlayerBullets(R,dt);

  R.enemies=R.enemies.filter(e=>{
    if(e.vanish)return false;
    if(e.hp>0)return true;
    if(e.boss){R.bossDefeated=true;R.total++;markTutorialBossDefeated();return false;}
    R.kills++;R.total++;R.xp+=1;tutorialHint(R,'kill');
    return false;
  });
  for(const a of R.allies)if(a.hp<=0&&!a.dead){a.dead=true;a.wasDown=true;pop(a.x,a.y-42,'戦闘不能','#ff8080');}
  updateRevive(R,dt);
  updateFacilities(R,dt);
  if(R.allies.every(a=>a.hp<=0)){gameOver();return;}
  checkMission(R,dt);
  for(const p of R.pops){p.y-=40*dt;p.life-=dt;}
  R.pops=R.pops.filter(p=>p.life>0);
  if(R.phaseT>=phaseSecondsOf(R.stage)&&!R.paused&&!R.over){
    if(R.challenge)challengePhaseClear(R);
    else if(R.stage&&R.phase>=phaseCountOf(R.stage)){
      const boss=stageBoss(R.stage);
      if(missionObjective(R.stage))return;
      if(!boss||R.bossDefeated)finishMission();
      else if(!R.bossStarted)beginChapterBoss(R,boss);
    }else if(!R.stage&&R.phase>=RUN_PHASES){R.won=true;gameOver();}
    else{openChestReport(R,phaseChest(R));}
  }
  if(!R.paused&&!R.over&&R.xp>=xpNeed(R.level))levelUp(R);
}


