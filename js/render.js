// ---- 描画 ----
// 撃つ方向に体の絵を向けるか。false にすると、戦闘中は待機ポーズのまま（武器の向きだけ狙いに合わせる）。
const FACE_FIRE_DIRECTION=false;
// 味方の弾。武器ごとに形と尾を変える（見た目だけで、当たり判定は変えない）。
function drawPlayerShot(b){
  const color=shotColor(b.element,'#fff3b0');
  const ang=Number.isFinite(b.vx)&&Number.isFinite(b.vy)?Math.atan2(b.vy,b.vx):(b.angle??0);
  const cs=Math.cos(ang),sn=Math.sin(ang);
  const trail=(len,width,alpha,col)=>{
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(b.x-cs*len,b.y-sn*len);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();
  };
  const dot=(r,col,alpha=1)=>{ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fill();ctx.restore();};
  ctx.save();
  switch(b.style){
    case 'FACILITY_CANNON': // 迎撃砲の爆発弾：大きめの火の玉
      trail(22,5,.45,'#ff9d5c');dot(5,'#ffb36b');dot(2.2,'#fff1d6');break;
    case 'FACILITY_GUN': // 迎撃銃の弱い弾：小さな黄色い粒
      trail(8,1.6,.5,'#e8f7b0');dot(2.2,'#f4ffd6');break;
    case 'AR': // 中くらいの弾に、長めの尾
      trail(18,3,.5,color);dot(3.8,color);dot(1.5,'#fff7e6');break;
    case 'SR': // 細く長い貫通レーザー
      trail(54,1.8,.3,color);trail(26,3.4,.6,color);dot(3.2,'#ffffff');break;
    case 'SG': // 散弾の粒（小さく、尾は短め）
      trail(5,1.6,.55,color);dot(2.4,color);break;
    case 'DAGGER': // 投げナイフ（刃の形）
      ctx.translate(b.x,b.y);ctx.rotate(ang);
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-6,-3.4);ctx.lineTo(-3.5,0);ctx.lineTo(-6,3.4);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fffdf0';ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(-3,-1.1);ctx.lineTo(-2,0);ctx.lineTo(-3,1.1);ctx.closePath();ctx.fill();
      break;
    case 'MISSILE': // 小型ミサイル（胴体と炎）
      ctx.translate(b.x,b.y);ctx.rotate(ang);
      ctx.globalAlpha=.85;ctx.fillStyle='#ffb347';ctx.beginPath();ctx.ellipse(-10,0,5,2.6,0,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=1;ctx.fillStyle='#e6edf5';ctx.fillRect(-6,-2.6,11,5.2);
      ctx.fillStyle='#ff6b64';ctx.beginPath();ctx.moveTo(5,-2.6);ctx.lineTo(9,0);ctx.lineTo(5,2.6);ctx.closePath();ctx.fill();
      break;
    default: // HG・ダガー以外の基本弾：従来どおり
      trail(13,2.5,.72,color);dot(3.6,color);dot(1.25,'#fffdf0');
  }
  ctx.restore();
}
function drawElementRing(x,y,rx,ry,element,width=2){
  const oldWidth=ctx.lineWidth;
  ctx.lineWidth=width;ctx.strokeStyle=shotColor(element,'#e2e9f2');
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.stroke();
  ctx.lineWidth=oldWidth;
}
function drawControlMarker(x,y,color){
  ctx.beginPath();ctx.moveTo(x-5,y-5);ctx.lineTo(x+5,y-5);ctx.lineTo(x,y+1);ctx.closePath();
  ctx.fillStyle=color;ctx.fill();
}
// 迎撃学園の拠点（八角形）。世界の中心に固定して描く
const SCHOOL_BASE={src:'assets/school/base.webp',width:120}; // 学園は前の1.5倍（道路幅40pxの3倍）
const schoolBaseImg=new Image();schoolBaseImg.src=SCHOOL_BASE.src;
function drawSchoolBase(){
  if(!schoolBaseImg.complete||!schoolBaseImg.naturalWidth)return;
  const w=SCHOOL_BASE.width,h=w*schoolBaseImg.naturalHeight/schoolBaseImg.naturalWidth;
  ctx.drawImage(schoolBaseImg,WW()/2-w/2,WH()/2-h/2,w,h);
}
// 特殊任務の目的地（救出地点・目的地）。防衛任務は学園そのものが目標なので描かない
function drawMissionTarget(){
  const m=run&&missionObjective(run.stage);if(!m||m.kind==='defend')return;
  const points=m.kind==='rescue'?[...rescueTargets(m).map((p,i)=>({...p,label:((run.rescueMask??0)&(1<<i))?'救助済み':'生存者 '+(i+1),done:!!((run.rescueMask??0)&(1<<i))})),{...rescueExit(m),label:'撤収地点（1人以上でクリア）',exit:true}]:[{...missionTarget(m),label:'探索目標'}];
  for(const p of points){
    if(p.x+120<camera.x||p.x-120>camera.x+W||p.y+80<camera.y||p.y-80>camera.y+H)continue;
    ctx.save();ctx.strokeStyle=p.exit||p.done?'#9fe8a0':'#ffe27a';ctx.lineWidth=3;ctx.setLineDash([8,6]);
    ctx.beginPath();ctx.arc(p.x,p.y,MISSION_REACH,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(p.label,p.x,p.y-MISSION_REACH-8);
    if(m.kind==='rescue'&&!p.exit&&!p.done){ctx.beginPath();ctx.arc(p.x,p.y-9,7,0,Math.PI*2);ctx.fill();ctx.fillRect(p.x-6,p.y,12,17);}
    ctx.restore();
  }
}
// 目的地が画面の外にあるとき、操作キャラの少し先に目的地の方向を矢印で示す
function drawMissionArrow(){
  const a=run&&manualUnit(run,mySlot()),p=run&&missionGuide(run,a),m=run&&missionObjective(run.stage);
  if(!p||!a)return;
  const targets=[{...p,color:'#ffe27a',label:m.kind==='rescue'&&rescueCount(run)<m.rescueOffsets.length?'救助':'目的地'}];
  if(m.kind==='rescue'&&rescueCount(run)>0){
    if(rescueCount(run)===m.rescueOffsets.length)targets.length=0;
    targets.push({...rescueExit(m),color:'#9fe8a0',label:'撤収'});
  }
  for(const target of targets){
    if(target.x>camera.x+8&&target.x<camera.x+W-8&&target.y>camera.y+8&&target.y<camera.y+H-8)continue;
    const dx=target.x-a.x,dy=target.y-a.y,d=Math.hypot(dx,dy);if(d<=0)continue;
    const ux=dx/d,uy=dy/d,x=a.x+ux*120,y=a.y+uy*120;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(uy,ux));
    ctx.fillStyle=target.color;ctx.strokeStyle='#141c2b';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-10,-12);ctx.lineTo(-4,0);ctx.lineTo(-10,12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    ctx.save();ctx.fillStyle=target.color;ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText(target.label,x,y+27);ctx.restore();
  }
}
// 左を向くか：撃っている間は撃つ向き、動いている間は移動する向き、止まっているときは最後の向きのまま
function facingLeft(a){
  const now=performance.now();
  if(a._px!==undefined){
    const dx=a.x-a._px,dy=a.y-a._py;
    if(Math.hypot(dx,dy)>.25&&Math.abs(dx)>=Math.abs(dy)*.5){a._moveLeft=dx<0;a._moveAt=now;}
  }
  a._px=a.x;a._py=a.y;
  if(!(a.flash>0)&&a._moveAt!==undefined&&now-a._moveAt<250)return a._moveLeft;
  return Math.cos(a.gunAngle??-1.3)<0;
}
function draw(){
  if(run)updateCamera(run);
  const g=ctx.createLinearGradient(0,0,0,H);
  const colors=run?.challenge?CHALLENGE_FIELD.color:run?.stage?.color;
  g.addColorStop(0,colors?.[0]||'#0b1230');g.addColorStop(1,colors?.[1]||'#1a0f2a');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  if(!run)return;
  ctx.save();ctx.translate(-camera.x,-camera.y);
  const weather=run.stage?.field??campaignChapter(run.stage)?.field;
  if(weather){
    ctx.strokeStyle=weather==='rain'?'rgba(128,203,232,.18)':'rgba(235,202,158,.18)';
    ctx.beginPath();
    const t=performance.now()*.001;
    for(let i=0;i<16;i++){
      const rain=weather==='rain',x=(i*71+t*(rain?16:59))%(W+32)-16,y=(i*43+t*(rain?105:10))%(zoneTop()+14)-14;
      ctx.moveTo(x,y);ctx.lineTo(x+(rain?-5:16),y+(rain?12:-3));
    }
    ctx.stroke();
  }

  // 地面（タイルマップ。地面は見た目だけで、当たり判定は障害物側で行う）
  drawGround(run.stage);
  drawResidential();
  // 救出・探索では学園を描かない（目的地へ向かうのが主役）
  if(!roamMission())drawSchoolBase();
  drawMissionTarget();
  drawMissionArrow();
  for(const w of run.cover){
    ctx.fillStyle=w.hp<=0?'#2b3340':w.temp?'#5a6fe0':'#64718b';
    ctx.fillRect(w.x-w.w/2,w.y-w.h/2,w.w,w.h);
    ctx.fillStyle='#161d2c';ctx.fillRect(w.x-w.w/2,w.y-w.h/2-5,w.w,3);
    ctx.fillStyle=w.temp?'#9baaff':'#8ee8ae';ctx.fillRect(w.x-w.w/2,w.y-w.h/2-5,w.w*Math.max(0,w.hp/w.max),3);
  }

  // 初期設備：迎撃砲（左）と迎撃銃（右）
  {const p=cannonPos();ctx.fillStyle='#5d6b86';ctx.fillRect(p.x-8,p.y-5,16,11);ctx.fillStyle='#c9d3e6';ctx.fillRect(p.x-3,p.y-10,10,6);}
  {const p=gunPos();ctx.fillStyle='#6f8a5a';ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d8e8c4';ctx.fillRect(p.x-1,p.y-9,2,8);}
  // 設備：電撃銃（光の線は発射から少しの間だけ見える）
  if(run.facilities?.has('electric')){const g=electricGunPos();ctx.fillStyle='#ffe066';ctx.beginPath();ctx.arc(g.x,g.y,9,0,Math.PI*2);ctx.fill();}
  for(const z of run.zaps??[]){ctx.strokeStyle='#ffe066';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(z.x1,z.y1);ctx.lineTo(z.x2,z.y2);ctx.stroke();ctx.lineWidth=1;}
  // 味方
  for(const a of run.allies){
    if(a.dead){
      ctx.fillStyle='#444';ctx.beginPath();ctx.arc(a.x,a.y,16,0,Math.PI*2);ctx.fill();
      continue;
    }
    const w=weaponOf(a.c);
    const controlled=run.controlled[a.owner]===a.idx;
    if(controlled){ctx.strokeStyle='rgba(140,170,255,.14)';ctx.setLineDash([6,8]);
    ctx.beginPath();ctx.arc(a.x,a.y,unitRange(a,run),0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([]);}
    const color=PLAYER_COLORS[a.owner]||'#abb5ca';
    const fired=(FACE_FIRE_DIRECTION||a.skin==='braid')?firingFrame(a):null,direction=firingDirection(a.gunAngle??-Math.PI/2);
    const layeredShot=FACE_FIRE_DIRECTION&&!fired&&a.flash>0&&a.c.wpn!=='BLADE';
    const pose=layeredShot?(direction===0?'up':direction===1?'down':null):unitPose(a);
    const frame=fired||poseFrame(a,pose)||braidIdleFrame(a),sprite=frame?.img||loadSkin(a.skin);
    const bob=fired||layeredShot?0:a.vertical?Math.sin(performance.now()*.023+a.idx)*1.4:0;
    const ready=!!(sprite?.complete&&sprite.naturalWidth>0);
    drawElementRing(a.x,ready?a.y-24:a.y,ready?23:20,ready?28:20,a.c.element);
    if(controlled)drawControlMarker(a.x,ready?a.y-55:a.y-24,color);
    ctx.textAlign='center';ctx.font='bold 9px system-ui';
    if(ready){
      const sw=frame?.w||sprite.naturalWidth,sh=frame?.h||sprite.naturalHeight;
      const scale=fired?Math.min(50/sh,63/sw):Math.min(48/sh,38/sw);
      const height=sh*scale,width=sw*scale;
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(a.x,a.y+2,13,4,0,0,Math.PI*2);ctx.fill();
      if(frame){
        if(layeredShot&&direction===0)drawLayeredShot(a,direction);
        const sidestep=fired?(direction===2?Math.max(0,width-34)*.25:direction===3?-Math.max(0,width-34)*.25:0):0;
        const x=a.x-width/2+sidestep,y=a.y-height+bob;
        ctx.drawImage(sprite,frame.x,frame.y,sw,sh,x,y,width,height);
        if(fired)drawSpriteFlash(a,x+fired.mx*width,y+fired.my*height);
      }
      else if(facingLeft(a)){
        ctx.save();ctx.translate(a.x,0);ctx.scale(-1,1);
        ctx.drawImage(sprite,-width/2,a.y-height+bob,width,height);ctx.restore();
      }else ctx.drawImage(sprite,a.x-width/2,a.y-height+bob,width,height);
      ctx.fillStyle=w.color;ctx.fillText(a.owner===CPU_OWNER?'CPU '+w.short:w.short,a.x,a.y+14);
    }else{
      ctx.fillStyle=w.color;ctx.beginPath();ctx.arc(a.x,a.y,17,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#0b0f1a';ctx.fillText(a.owner===CPU_OWNER?'CPU '+w.short:w.short,a.x,a.y+4);
    }
    if(layeredShot){
      if(direction!==0||!ready||!frame)drawLayeredShot(a,direction);
    }else if(!fired)drawWeapon(a,bob);
    const allyElement=ELEMENTS[a.c.element];
    if(allyElement){ctx.beginPath();ctx.fillStyle='#11202f';ctx.arc(a.x+17,a.y-25,7,0,Math.PI*2);ctx.fill();
      ctx.font='bold 9px system-ui';ctx.fillStyle=allyElement.color;ctx.fillText(allyElement.label,a.x+17,a.y-22);}
    const ratio=Math.max(0,a.hp/a.maxHp);
    ctx.fillStyle='#ddd';ctx.font='10px system-ui';
    if(a.c.wpn==='BLADE')ctx.fillText('近接',a.x,a.y+36);
    ctx.fillStyle='#222';ctx.fillRect(a.x-22,a.y+24,44,4);
    ctx.fillStyle=ratio>0.3?'#7dff9a':'#ff7070';ctx.fillRect(a.x-22,a.y+24,44*ratio,4);
  }

  // 敵
  for(const e of run.enemies)drawEnemy(e);
  for(const s of run.slashes||[]){
    ctx.save();ctx.globalAlpha=Math.min(1,s.t/.18);
    ctx.lineCap='round';ctx.strokeStyle=shotColor(s.element,'#f8d78a');ctx.lineWidth=7;
    ctx.beginPath();ctx.arc(s.x,s.y,s.radius,s.angle-s.arc,s.angle+s.arc);ctx.stroke();
    ctx.strokeStyle='#fff8e0';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(s.x,s.y,s.radius-3,s.angle-s.arc*.87,s.angle+s.arc*.87);ctx.stroke();
    ctx.restore();
  }

  // 弾
  for(const b of run.bullets)drawPlayerShot(b);
  drawZones(run.zones);
  drawGolems(run.golems);

  for(const b of run.enemyShots){ctx.fillStyle=shotColor(b.element,'#fb735e');ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();}
  drawBlastImpacts(run.blastImpacts);
  // ポップアップ
  ctx.font='bold 13px system-ui';ctx.textAlign='center';
  for(const p of run.pops){
    ctx.globalAlpha=Math.max(0,p.life/0.8);
    ctx.fillStyle=p.c;ctx.fillText(p.t,p.x,p.y);
  }
  ctx.globalAlpha=1;
  ctx.restore();
}

// 範囲魔法の陣：色のついた円と、回転する印
function drawZones(zones){
  if(!zones?.length)return;
  const now=performance.now();
  ctx.save();
  for(const z of zones){
    const fade=clamp(Math.min(1,z.life/.6),0,1),pulse=.5+.5*Math.sin(now*.008+z.x);
    const color='#c9b6f2';
    ctx.globalAlpha=fade*(.16+.08*pulse);ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=fade*(.7+.2*pulse);ctx.strokeStyle=color;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=fade*.55;ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(z.x,z.y,z.r*.62,0,Math.PI*2);ctx.stroke();
    const spin=now*.002;
    for(let i=0;i<6;i++){
      const a=spin+i*Math.PI/3,cx=Math.cos(a),cy=Math.sin(a);
      ctx.beginPath();ctx.moveTo(z.x+cx*z.r*.62,z.y+cy*z.r*.62);ctx.lineTo(z.x+cx*z.r,z.y+cy*z.r);ctx.stroke();
    }
  }
  ctx.restore();
}
// 召喚魔法のゴーレム：小さな石の体と光る目
function drawGolems(golems){
  if(!golems?.length)return;
  const now=performance.now();
  ctx.save();
  for(const g of golems){
    const fade=clamp(Math.min(1,g.life/1.5),0,1),bob=Math.sin(now*.012+g.x)*1.5;
    const x=g.x,y=g.y+bob,eye=shotColor(g.element,'#ffd27a');
    ctx.globalAlpha=fade*.3;ctx.fillStyle='#000';
    ctx.beginPath();ctx.ellipse(x,g.y+2,11,3.5,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=fade;
    ctx.fillStyle='#8a6a48';ctx.fillRect(x-10,y-18,20,18);
    ctx.fillStyle='#a88660';ctx.fillRect(x-8,y-26,16,9);
    ctx.strokeStyle='#3a2b1d';ctx.lineWidth=1.5;ctx.strokeRect(x-10,y-18,20,18);ctx.strokeRect(x-8,y-26,16,9);
    ctx.fillStyle=eye;ctx.fillRect(x-5,y-23,3,3);ctx.fillRect(x+2,y-23,3,3);
    if(g.maxHp){ctx.fillStyle='#000';ctx.fillRect(x-11,y-33,22,3);ctx.fillStyle='#9fd98a';ctx.fillRect(x-11,y-33,22*clamp(g.hp/g.maxHp,0,1),3);}
  }
  ctx.restore();
}
function drawBlastImpacts(effects){
  if(!effects?.length)return;
  const reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  ctx.save();
  for(const e of effects){
    const t=clamp(1-e.life/BLAST_FX_TIME,0,1),alpha=1-t,ease=1-(1-t)*(1-t);
    // 爆発の範囲：範囲魔法の陣と同じ薄さの赤い円（ダメージの届く範囲）。だんだん消える
    if(e.zone>0){
      const f=clamp(e.zone/BLAST_RANGE_TIME,0,1),r=e.radius??ROCKET_BLAST_RADIUS;
      ctx.globalAlpha=f*.16;ctx.fillStyle='#ff4d4d';
      ctx.beginPath();ctx.arc(e.x,e.y,r,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=f*.6;ctx.strokeStyle='#ff6b6b';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(e.x,e.y,r,0,Math.PI*2);ctx.stroke();
    }
    const color=shotColor(e.element,'#ffab58'),edge=shotColor(e.element,'#ffd088');
    // 実際の爆発範囲（ダメージの届く円）に合わせて、大きく広げる
    const big=(e.radius??ROCKET_BLAST_RADIUS)*(reduce?.6:.35+.75*ease);
    // 1. 中心の閃光（最初の一瞬だけ強く光る）
    if(!reduce&&t<.28){
      ctx.globalAlpha=(1-t/.28)*.9;ctx.fillStyle='#fff6d8';
      ctx.beginPath();ctx.arc(e.x,e.y,14+big*.18,0,Math.PI*2);ctx.fill();
    }
    // 2. 広がる火球
    ctx.globalAlpha=alpha*.34;ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(e.x,e.y,big*.85,0,Math.PI*2);ctx.fill();
    // 3. 衝撃波（太いリングと、その内側の細いリング）
    ctx.globalAlpha=alpha*.95;ctx.strokeStyle=edge;ctx.lineWidth=3.2*(1-t)+1;
    ctx.beginPath();ctx.arc(e.x,e.y,big,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=alpha*.55;ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(e.x,e.y,big*.66,0,Math.PI*2);ctx.stroke();
    if(!reduce){
      // 4. 火花：中心から四方へ飛び散る（位置で向きを決めるので、毎フレーム同じ形）
      const sparks=12,seed=(e.x*.37+e.y*.11)%1.2;
      ctx.lineCap='round';ctx.strokeStyle='#ffe5ac';
      for(let i=0;i<sparks;i++){
        const a=seed+i*Math.PI*2/sparks,len=big*(.45+.5*((i*7)%5)/4),near=len*(.25+ease*.5);
        ctx.globalAlpha=alpha*(.7+.3*((i*3)%2));ctx.lineWidth=2.2*(1-t)+.6;
        ctx.beginPath();
        ctx.moveTo(e.x+Math.cos(a)*near,e.y+Math.sin(a)*near);
        ctx.lineTo(e.x+Math.cos(a)*(near+len*.5),e.y+Math.sin(a)*(near+len*.5));
        ctx.stroke();
      }
      // 5. 煙：少し遅れて、暗く広がる
      if(t>.3){
        ctx.globalAlpha=Math.min(.45,(t-.3)/.7*.5)*(1-t*.4);ctx.fillStyle='#2e2838';
        ctx.beginPath();ctx.arc(e.x,e.y-big*.1,big*(.5+.3*(t-.3)),0,Math.PI*2);ctx.fill();
      }
    }
  }
  ctx.restore();
}
function drawEnemy(e){
  const boss=e.boss&&stageBoss(run?.stage);
  const skin=boss?.art??run?.stage?.enemyArt??campaignChapter(run?.stage)?.skins?.[e.type];
  const attr=ELEMENTS[e.element],img=(!boss&&monsterSprite(e.mon))||(skin&&enemySprite(skin))||enemySprite(e.type);
  ctx.fillStyle=img?'rgba(13,17,25,.48)':attr?.fill||'#e04f5f';
  ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,Math.PI*2);ctx.fill();
  drawElementRing(e.x,e.y,e.r+1,e.r+1,e.element,e.type==='tank'?2.5:2);
  if(boss&&e.engaged){
    if(boss.pattern==='lanes'||boss.pattern==='crossfire'||boss.pattern==='charge'){
      // 予告の帯はボスから学園へ向かって伸ばす（ローカルの +y を学園の向きに合わせる）
      const lanes=boss.pattern==='crossfire'?beaconLanes(e):boss.pattern==='charge'?[0]:bossLanes();
      const dir=bossFireDir(e),c=BASE_CENTER(),len=Math.hypot(c.x-e.x,c.y-e.y);
      ctx.fillStyle=boss.pattern==='lanes'?'rgba(101,200,255,.14)':'rgba(255,156,86,.22)';
      ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.atan2(dir.y,dir.x)-Math.PI/2);
      for(const x of lanes)ctx.fillRect(-x-23,0,46,len);
      ctx.restore();
    }
    ctx.strokeStyle=ELEMENTS[e.element]?.color??'#fcb773';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(e.x,e.y,e.r+6,0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;
  }
  if(img){
    const diameter=e.r*2+1.5;
    const scale=diameter/Math.max(img.naturalWidth,img.naturalHeight);
    const w=Math.max(img.naturalWidth*scale,e.type==='fast'?e.r*1.45:0),h=img.naturalHeight*scale;
    ctx.drawImage(img,e.x-w/2,e.y-h/2,w,h);
  }
  if(e.engaged&&!boss){ctx.fillStyle='#ffedba';ctx.beginPath();ctx.arc(e.x+e.r+5,e.y,2.2,0,Math.PI*2);ctx.fill();}
  if(attr){
    const x=e.x+e.r*.79,y=e.y+e.r*.78;
    ctx.fillStyle='#141c2bee';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    ctx.textAlign='center';ctx.font='bold 9px system-ui';ctx.fillStyle=attr.color;ctx.fillText(attr.label,x,y+3);
  }
  ctx.fillStyle='#222';ctx.fillRect(e.x-e.r,e.y-e.r-6,e.r*2,3);
  ctx.fillStyle=boss?'#ffbe78':'#7dff9a';ctx.fillRect(e.x-e.r,e.y-e.r-6,e.r*2*Math.max(0,e.hp/e.max),3);
  if(boss){
    ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffedca';
    ctx.fillText(e.engaged?(boss.warning??'溜め攻撃'):boss.name,e.x,e.y-e.r-10);
  }
}


