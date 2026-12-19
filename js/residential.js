// 第1章の街区。世界座標から配置を再現するので、広い探索世界でも全件を保持しない。
const RESIDENTIAL_BLOCK=480;
function residentialStage(stage){return groundLayoutIdFor(stage)==='chapter-1';}
function residentialObstacles(stage,x0,y0,x1,y1){
  if(!residentialStage(stage))return [];
  const c=BASE_CENTER(),m=missionObjective(stage),safe=[{x:c.x,y:c.y,r:150},{x:c.x,y:c.y-190,r:180}];
  if(m?.at){safe.push({...missionTarget(m),r:90});if(m.kind==='rescue')safe.push(...rescueTargets(m).map(p=>({...p,r:90})),{...rescueExit(m),r:90});}
  const out=[],B=RESIDENTIAL_BLOCK;
  for(let iy=Math.floor((y0-c.y)/B);iy<=Math.floor((y1-c.y)/B);iy++)for(let ix=Math.floor((x0-c.x)/B);ix<=Math.floor((x1-c.x)/B);ix++){
    const x=c.x+ix*B,y=c.y+iy*B;
    const objects=[{x:x+240,y:y+200,w:220,h:140,kind:'house',variant:Math.floor(groundHash(ix,iy,87)*3)},
      {x:x+195,y:y+368,w:170,h:16,kind:'fence',variant:0}];
    for(const o of objects){
      if(o.x-o.w/2<0||o.y-o.h/2<0||o.x+o.w/2>WW()||o.y+o.h/2>WH())continue;
      if(safe.some(p=>Math.hypot(Math.max(0,Math.abs(p.x-o.x)-o.w/2),Math.max(0,Math.abs(p.y-o.y)-o.h/2))<p.r))continue;
      if(o.x+o.w/2>=x0&&o.x-o.w/2<=x1&&o.y+o.h/2>=y0&&o.y-o.h/2<=y1)out.push(o);
    }
  }
  return out;
}
function streetSegment(x,y,dx,dy,r=0){
  let t=Infinity,wall=null;
  const obstacles=residentialObstacles(run?.stage,Math.min(x,x+dx)-r,Math.min(y,y+dy)-r,Math.max(x,x+dx)+r,Math.max(y,y+dy)+r);
  for(const o of obstacles){const k=coverHit(x,y,dx,dy,{...o,w:o.w+2*r,h:o.h+2*r});if(k<t){t=k;wall=o;}}
  return {t,wall};
}
// まず最も近い建物の角へ回り込む。経路の計算は進行方向の近くの街区だけで行う。
function streetWaypoint(a,x,y,r=12){
  const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy),scale=Math.min(1,900/(d||1));
  const hit=streetSegment(a.x,a.y,dx*scale,dy*scale,r+3);
  if(!hit.wall)return {x,y};
  const o=hit.wall,hw=o.w/2+r+5,hh=o.h/2+r+5;
  const corners=[{x:o.x-hw,y:o.y-hh},{x:o.x+hw,y:o.y-hh},{x:o.x+hw,y:o.y+hh},{x:o.x-hw,y:o.y+hh}];
  const box={...o,w:o.w+2*r+4,h:o.h+2*r+4};
  const clear=(p,q)=>coverHit(p.x,p.y,q.x-p.x,q.y-p.y,box)===Infinity;
  const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
  let best=null,cost=Infinity;
  for(const p of corners){
    if(!clear(a,p)||dist(a,p)<1)continue;
    if(clear(p,{x,y})){const n=dist(a,p)+dist(p,{x,y});if(n<cost){cost=n;best=p;}}
    for(const q of corners)if(clear(p,q)&&clear(q,{x,y})){
      const n=dist(a,p)+dist(p,q)+dist(q,{x,y});if(n<cost){cost=n;best=p;}
    }
  }
  return best??{x,y};
}
// 軸ごとの掃引判定で壁沿いに滑らせる。ダッシュも屋内を通り抜けない。
function streetMove(a,x,y,r=12){
  for(const axis of ['x','y']){
    const delta=(axis==='x'?x:y)-a[axis],hit=streetSegment(a.x,a.y,axis==='x'?delta:0,axis==='y'?delta:0,r);
    a[axis]+=delta*(hit.t===Infinity?1:Math.max(0,hit.t-.001));
  }
}
function streetUnstick(a,r=12){
  for(const o of residentialObstacles(run?.stage,a.x-r,a.y-r,a.x+r,a.y+r)){
    const hw=o.w/2+r,hh=o.h/2+r,dx=a.x-o.x,dy=a.y-o.y;
    if(Math.abs(dx)<hw&&Math.abs(dy)<hh){
      if(hw-Math.abs(dx)<hh-Math.abs(dy))a.x=o.x+(dx<0?-1:1)*(hw+1);
      else a.y=o.y+(dy<0?-1:1)*(hh+1);
    }
  }
}
function drawResidential(){
  if(!residentialStage(run?.stage))return;
  const c=BASE_CENTER(),B=RESIDENTIAL_BLOCK;
  ctx.save();
  // 道路の白線と交差点の横断歩道。道路・歩道・庭の区切りは地面タイル側で描く。
  ctx.strokeStyle='#b9b8aa';ctx.lineWidth=2;ctx.setLineDash([22,24]);
  for(let i=Math.floor((camera.x-c.x)/B);i<=Math.ceil((camera.x+W-c.x)/B);i++){
    const x=c.x+i*B;ctx.beginPath();ctx.moveTo(x,camera.y);ctx.lineTo(x,camera.y+H);ctx.stroke();
  }
  for(let j=Math.floor((camera.y-c.y)/B);j<=Math.ceil((camera.y+H-c.y)/B);j++){
    const y=c.y+j*B;ctx.beginPath();ctx.moveTo(camera.x,y);ctx.lineTo(camera.x+W,y);ctx.stroke();
    ctx.fillStyle='#c8c6b5';
    for(let i=Math.floor((camera.x-c.x)/B);i<=Math.ceil((camera.x+W-c.x)/B);i++)for(let k=-40;k<=40;k+=16)ctx.fillRect(c.x+i*B+k,y+66,9,24);
  }
  ctx.setLineDash([]);
  for(const o of residentialObstacles(run.stage,camera.x-20,camera.y-20,camera.x+W+20,camera.y+H+20)){
    const x=o.x-o.w/2,y=o.y-o.h/2;
    ctx.fillStyle='#18212766';ctx.fillRect(x+7,y+9,o.w,o.h);
    if(o.kind==='fence'){
      ctx.fillStyle='#8d928d';ctx.fillRect(x,y,o.w,o.h);ctx.strokeStyle='#404a48';ctx.lineWidth=2;ctx.strokeRect(x,y,o.w,o.h);
      for(let k=0;k<o.w;k+=24){ctx.beginPath();ctx.moveTo(x+k,y);ctx.lineTo(x+k,y+o.h);ctx.stroke();}
      continue;
    }
    const palette=[['#79605a','#a17e6d'],['#596f79','#7d9298'],['#77765e','#9b9777']][o.variant];
    ctx.fillStyle='#c0b7a0';ctx.fillRect(x,y,o.w,o.h);
    ctx.strokeStyle='#283537';ctx.lineWidth=3;ctx.strokeRect(x,y,o.w,o.h);
    ctx.fillStyle=palette[0];ctx.fillRect(x-3,y-3,o.w+6,o.h-22);
    ctx.fillStyle=palette[1];ctx.beginPath();ctx.moveTo(x-3,y-3);ctx.lineTo(o.x,y+o.h*.40);ctx.lineTo(x+o.w+3,y-3);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#303b3b';ctx.beginPath();ctx.moveTo(x-3,y-3);ctx.lineTo(o.x,y+o.h*.40);ctx.lineTo(x+o.w+3,y-3);ctx.moveTo(o.x,y+o.h*.40);ctx.lineTo(o.x,y+o.h-25);ctx.stroke();
    ctx.strokeStyle='#27343955';ctx.lineWidth=1;
    for(let k=18;k<o.h-24;k+=16){ctx.beginPath();ctx.moveTo(x,y+k);ctx.lineTo(x+o.w,y+k);ctx.stroke();}
    ctx.fillStyle='#384849';ctx.fillRect(x+28,y+o.h-20,30,14);ctx.fillRect(x+o.w-58,y+o.h-20,30,14);
    ctx.fillStyle='#5b4c42';ctx.fillRect(o.x-10,y+o.h-24,20,24);
    ctx.fillStyle='#a7aaa0';ctx.fillRect(x+o.w-46,y+24,24,25);ctx.strokeStyle='#3b4849';ctx.strokeRect(x+o.w-46,y+24,24,25);
    // 破損した屋根と庭の雑草を控えめに加える。
    ctx.strokeStyle='#303c3b';ctx.beginPath();ctx.moveTo(x+35,y+38);ctx.lineTo(x+46,y+51);ctx.lineTo(x+39,y+63);ctx.stroke();
    ctx.fillStyle='#566b48';ctx.fillRect(x-8,y+o.h-8,8,16);ctx.fillRect(x+o.w+3,y+o.h-6,10,12);
  }
  ctx.restore();
}
