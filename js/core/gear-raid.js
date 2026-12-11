// ---- 装備依頼の戦闘（弾幕）----
// 依頼を出すと依頼ボスとの弾幕戦になる。ボスは最初から画面上にいて、弾をばら撒く。
// プレイヤーは下の方を動いて弾をよける。自機は自動で上に撃つ。
// 制限時間内にボスを倒すと装備が届く。時間切れ・HP切れは失敗（スタミナは戻らない）。
// 調整する数字は RAID_TUNE と GEAR_QUESTS（equipment.js）にまとめてある。

const RAID_W=360,RAID_H=600;
const RAID_TUNE={
  playerHp:5,          // 自機のHP（被弾1回で1減る）
  invincible:1.5,      // 被弾後の無敵時間（秒）
  speed:300,           // 移動速度（px/秒）
  fireCd:0.1,          // 自機の発射間隔（秒）
  shotSpeed:900,       // 自機の弾の速さ（速いほど、動くボスに当たりやすい）
  bossRadius:34,       // ボスの大きさ
  patternSec:4,        // 弾の型が切り替わるまでの秒数
  rageRate:0.5,        // ボスのHPがこの割合以下で、弾の密度が上がる
  retreatMs:60*1000,   // 撤退してスタミナが戻る時間（開始から）
};
const RAID_KEY={ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down'};
const raidKeys={};
let raid=null;          // 進行中の戦闘
let raidFrame=0,raidLast=0;

// 弾の型：0＝放射（輪）、1＝狙い撃ち（扇）、2＝渦、3＝壁（隙間あり）
const RAID_PATTERN_COUNT=4;

function openGearRaid(q,quest){
  raid={
    q,cap:quest.cap,
    t:0,left:q.limit,elapsed:0,
    hp:RAID_TUNE.playerHp,inv:0,
    px:RAID_W/2,py:500,target:null,
    bossHp:q.hp,bossMax:q.hp,bx:RAID_W/2,by:110,
    shots:[],bullets:[],fireCd:0,
    pattern:0,patT:0,emitT:0,spin:0,
    state:'play',msg:'',hudKey:'',
  };
  for(const k of Object.keys(raidKeys))delete raidKeys[k];
  $('raidTitle').textContent=`装備依頼：${q.boss}`;
  $('raidResult').hidden=true;
  $('raidRetreat').hidden=false;
  $('raidOv').classList.add('show');
  raidLast=performance.now();
  cancelAnimationFrame(raidFrame);
  raidFrame=requestAnimationFrame(raidTick);
}

function raidTick(now){
  if(!raid)return;
  const dt=Math.min(.05,(now-raidLast)/1000);
  raidLast=now;
  if(raid.state==='play')raidUpdate(dt);
  raidDraw();
  raidHud();
  if(raid)raidFrame=requestAnimationFrame(raidTick);
}

function raidShot(r,x,y,vx,vy){r.bullets.push({x,y,vx,vy});}

// 弾の型を1回分出す。次に出すまでの時間を emitT に入れる。
function raidEmit(r){
  const rate=(r.bossHp<=r.bossMax*RAID_TUNE.rageRate?1.3:1)*r.q.mult;
  const p=r.pattern;
  if(p===0){
    const n=Math.round(10*rate),off=r.t*0.6;
    for(let i=0;i<n;i++){const a=off+i/n*Math.PI*2;raidShot(r,r.bx,r.by,Math.cos(a)*130,Math.sin(a)*130);}
    r.emitT=1.1/rate;
  }else if(p===1){
    const a=Math.atan2(r.py-r.by,r.px-r.bx),n=Math.round(3*rate);
    for(let i=0;i<n;i++){const aa=a+(i-(n-1)/2)*0.16;raidShot(r,r.bx,r.by,Math.cos(aa)*230,Math.sin(aa)*230);}
    r.emitT=1.0/rate;
  }else if(p===2){
    r.spin+=0.37;
    raidShot(r,r.bx,r.by,Math.cos(r.spin)*130,Math.sin(r.spin)*130);
    r.emitT=0.1/rate;
  }else{
    const gap=40+Math.random()*(RAID_W-120),half=Math.max(22,28/rate);
    for(let x=10;x<RAID_W;x+=30)if(Math.abs(x-gap)>half)raidShot(r,x,-8,0,170);
    r.emitT=0.9/rate;
  }
}

function raidUpdate(dt){
  const r=raid,R=RAID_TUNE;
  r.t+=dt;r.elapsed+=dt;r.left-=dt;
  r.inv=Math.max(0,r.inv-dt);

  // 自機の移動：キーがあればキー、なければ指（マウス）の位置へ向かう
  const ax=(raidKeys.right?1:0)-(raidKeys.left?1:0),ay=(raidKeys.down?1:0)-(raidKeys.up?1:0);
  if(ax||ay){
    const len=Math.hypot(ax,ay);
    r.px+=ax/len*R.speed*dt;r.py+=ay/len*R.speed*dt;
    r.target=null;
  }else if(r.target){
    const dx=r.target.x-r.px,dy=r.target.y-r.py,d=Math.hypot(dx,dy);
    if(d>0){const s=Math.min(d,R.speed*1.4*dt);r.px+=dx/d*s;r.py+=dy/d*s;}
  }
  r.px=clamp(r.px,14,RAID_W-14);
  r.py=clamp(r.py,300,RAID_H-20);

  // ボスは左右にゆっくり揺れる
  r.bx=RAID_W/2+Math.sin(r.t*0.8)*110;
  r.by=110+Math.sin(r.t*1.7)*8;

  // 弾の型の切り替えと発射
  r.patT+=dt;
  if(r.patT>=R.patternSec){r.patT=0;r.pattern=(r.pattern+1)%RAID_PATTERN_COUNT;r.emitT=0;}
  r.emitT-=dt;
  if(r.emitT<=0)raidEmit(r);

  // 弾の移動
  for(const b of r.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;}
  r.bullets=r.bullets.filter(b=>b.x>-20&&b.x<RAID_W+20&&b.y>-20&&b.y<RAID_H+20);

  // 自機の発射と命中
  r.fireCd-=dt;
  if(r.fireCd<=0){r.shots.push({x:r.px,y:r.py-12});r.fireCd=R.fireCd;}
  for(const s of r.shots)s.y-=R.shotSpeed*dt;
  r.shots=r.shots.filter(s=>{
    if(s.y<-10)return false;
    if(Math.hypot(s.x-r.bx,s.y-r.by)<R.bossRadius+3){r.bossHp-=1;return false;}
    return true;
  });

  // 被弾
  if(r.inv<=0){
    const hit=r.bullets.findIndex(b=>Math.hypot(b.x-r.px,b.y-r.py)<4+6);
    if(hit>=0){
      r.bullets.splice(hit,1);
      r.hp--;r.inv=R.invincible;
    }
  }

  if(r.bossHp<=0)raidEnd(true);
  else if(r.left<=0){r.reason='時間切れ';raidEnd(false);}
  else if(r.hp<=0){r.reason='HP切れ';raidEnd(false);}
}

// 勝ち：装備を1つ受け取る。負け：スタミナは戻らない。
function raidEnd(won){
  const r=raid;
  r.state=won?'clear':'fail';
  equipQuest=null;
  if(won){
    const slot=GEAR_SLOTS[Math.floor(Math.random()*GEAR_SLOTS.length)];
    const grade=Math.floor(Math.random()*(r.cap+1));
    const g=makeGear(slot.key,grade);
    r.msg=`${r.q.boss}を撃破！ ${slot.label}の${describeGear(g)}を手に入れました。`;
  }else{
    r.msg=`依頼失敗（${r.reason}）。スタミナは戻りません。`;
  }
  save();
  $('raidResultText').textContent=r.msg;
  $('raidResult').hidden=false;
  $('raidRetreat').hidden=true;
}

// 撤退。開始から1分以内ならスタミナが戻る（cancelGearQuest と同じ判定）。
function raidRetreat(){
  if(!raid||raid.state!=='play')return;
  cancelGearQuest();
  gearQuestMessage=raid.elapsed*1000<=RAID_TUNE.retreatMs?'撤退しました。スタミナは戻りました。':'撤退しました。スタミナは戻りません。';
  closeGearRaid();
}

function closeGearRaid(){
  if(raid&&raid.state!=='play'){
    gearQuestMessage=raid.msg;
  }
  raid=null;
  cancelAnimationFrame(raidFrame);
  $('raidOv').classList.remove('show');
  renderGearQuest();renderGear();renderMenu();
}

function raidHud(){
  const r=raid;
  const key=`${Math.ceil(r.left)}|${r.hp}|${Math.ceil(r.bossHp)}`;
  if(r.hudKey===key)return;
  r.hudKey=key;
  $('raidHud').textContent=`残り ${Math.max(0,Math.ceil(r.left))}秒｜自機HP ${'♥'.repeat(Math.max(0,r.hp))}${'♡'.repeat(Math.max(0,RAID_TUNE.playerHp-r.hp))}｜${r.q.boss} ${Math.max(0,Math.ceil(r.bossHp))}/${r.bossMax}`;
}

function raidDraw(){
  const c=$('raidCanvas');if(!c)return;
  const g=c.getContext('2d'),r=raid;
  g.clearRect(0,0,RAID_W,RAID_H);
  const bg=g.createLinearGradient(0,0,0,RAID_H);
  bg.addColorStop(0,'#14213d');bg.addColorStop(1,'#080d1a');
  g.fillStyle=bg;g.fillRect(0,0,RAID_W,RAID_H);
  // 床のライン
  g.strokeStyle='rgba(170,200,255,.08)';g.lineWidth=1;
  for(let y=40;y<RAID_H;y+=40){g.beginPath();g.moveTo(0,y);g.lineTo(RAID_W,y);g.stroke();}

  // 残り時間で警戒ライン
  g.fillStyle='rgba(255,120,120,.10)';g.fillRect(0,RAID_H-40,RAID_W,40);

  // ボス（HP バー付き）
  const bossR=RAID_TUNE.bossRadius,rage=r.bossHp<=r.bossMax*RAID_TUNE.rageRate;
  g.beginPath();g.arc(r.bx,r.by,bossR+8,0,Math.PI*2);g.fillStyle=rage?'rgba(255,90,90,.25)':'rgba(255,200,120,.18)';g.fill();
  g.beginPath();g.arc(r.bx,r.by,bossR,0,Math.PI*2);g.fillStyle=rage?'#b8423f':'#7a5a9e';g.fill();
  g.lineWidth=2;g.strokeStyle='#ffe1a4';g.stroke();
  g.fillStyle='#ffffff';g.beginPath();g.arc(r.bx-10,r.by-4,4,0,Math.PI*2);g.arc(r.bx+10,r.by-4,4,0,Math.PI*2);g.fill();
  g.fillStyle='#000';g.beginPath();g.arc(r.bx-10,r.by-4,2,0,Math.PI*2);g.arc(r.bx+10,r.by-4,2,0,Math.PI*2);g.fill();
  g.fillStyle='rgba(0,0,0,.5)';g.fillRect(RAID_W/2-120,14,240,12);
  g.fillStyle=rage?'#ff7a6e':'#ffbe78';g.fillRect(RAID_W/2-120,14,240*Math.max(0,r.bossHp/r.bossMax),12);
  g.fillStyle='#fff5dd';g.font='bold 13px system-ui,sans-serif';g.textAlign='center';
  g.fillText(r.q.boss,RAID_W/2,40);

  // 自機の弾
  g.fillStyle='#ffe98a';
  for(const s of r.shots)g.fillRect(s.x-1.5,s.y-6,3,12);

  // 敵の弾
  for(const b of r.bullets){
    g.beginPath();g.arc(b.x,b.y,6,0,Math.PI*2);g.fillStyle='rgba(255,90,140,.3)';g.fill();
    g.beginPath();g.arc(b.x,b.y,3.5,0,Math.PI*2);g.fillStyle='#ffd0de';g.fill();
  }

  // 自機（無敵中は点滅）
  if(r.inv<=0||Math.floor(r.inv*12)%2===0){
    g.beginPath();g.moveTo(r.px,r.py-12);g.lineTo(r.px+9,r.py+9);g.lineTo(r.px-9,r.py+9);g.closePath();
    g.fillStyle='#7fd8ff';g.fill();
    g.beginPath();g.arc(r.px,r.py,4,0,Math.PI*2);g.fillStyle='#fff';g.fill();
  }
}

// 指（マウス）の位置を自機の目標にする
function raidPointer(e){
  if(!raid||raid.state!=='play')return;
  const c=$('raidCanvas'),rect=c.getBoundingClientRect();
  raid.target={x:(e.clientX-rect.left)*RAID_W/rect.width,y:(e.clientY-rect.top)*RAID_H/rect.height};
}

addEventListener('keydown',e=>{
  const k=RAID_KEY[e.key];
  if(k&&raid){raidKeys[k]=true;e.preventDefault();}
});
addEventListener('keyup',e=>{const k=RAID_KEY[e.key];if(k)raidKeys[k]=false;});
$('raidCanvas').addEventListener('pointerdown',e=>{raidPointer(e);$('raidCanvas').setPointerCapture?.(e.pointerId);});
$('raidCanvas').addEventListener('pointermove',raidPointer);
$('raidRetreat').onclick=()=>raidRetreat();
$('raidClose').onclick=()=>closeGearRaid();
