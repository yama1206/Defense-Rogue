// ---- 外部音源不要のオリジナルBGM・効果音 ----
const BGM_PATTERNS={
  menu:{
    beat:.275, lead:[69,0,72,76,74,72,0,67,69,0,72,76,79,76,74,0,65,0,69,72,71,69,0,64,67,0,71,74,76,74,71,0],
    bass:[45,48,41,43], arp:[[57,64,69],[60,67,72],[53,60,65],[55,62,67]]
  },
  battle:{
    beat:.177, lead:[64,0,67,69,0,71,69,67,64,0,67,71,72,0,71,67,62,0,65,67,0,69,67,65,59,0,62,66,69,67,66,0],
    bass:[40,48,50,47], arp:[[52,59,64],[48,55,60],[50,57,62],[47,54,59]]
  }
};
const FX_TYPES=new Set(['ZONE','SUMMON','AR','SR','blade','enemy','hit','cover','reload','skill','card','over','coin','recruitScan','recruitVerify','recruitLock','recruitPickupLock','recruitR','recruitSR','recruitSSR','loginChime','loginPen']);
// 効果音・BGMの音源ファイル（出どころは docs/sound-sources.md）。読めない音は合成音に戻す。
const SE_FILES=Object.fromEntries(['ZONE','SUMMON','AR','SR','blade','enemy','hit','cover','reload','skill','card','over','coin','recruitScan','recruitVerify','recruitLock','recruitPickupLock','recruitR','recruitSR','recruitSSR','loginChime','loginPen'].map(k=>[k,`assets/audio/se/${k}.mp3`]));
const BGM_FILES={menu:'assets/audio/bgm/menu.mp3',battle:'assets/audio/bgm/battle.mp3',boss:'assets/audio/bgm/boss.mp3'};
const AUDIO={
  ctx:null,music:null,effects:null,out:null,noise:null,step:0,next:0,mode:null,level:{bgm:.55,se:.7},last:new Map(),
  sampleBuf:new Map(),bgmBuf:new Map(),bgm:null,loading:new Set(),
  load(){
    let old=null;try{old=JSON.parse(gameStorage.getItem('dd_audio')||'null');}catch{}
    for(const k of ['bgm','se'])if(typeof old?.[k]==='number'&&Number.isFinite(old[k]))this.level[k]=clamp(old[k],0,1);
    for(const k of ['bgm','se']){
      const prefixes=['','settings-'];
      const sync=()=>{
        const value=String(Math.round(this.level[k]*100));
        for(const key of prefixes){$(key+k+'Volume').value=value;$(key+k+'Value').textContent=value+'%';}
      };
      sync();
      for(const key of prefixes){
        const input=$(key+k+'Volume');
        input.oninput=()=>{
          this.level[k]=clamp(Number(input.value)/100,0,1);sync();this.mix();
          try{gameStorage.setItem('dd_audio',JSON.stringify(this.level));}catch{}
        };
        input.onchange=()=>{if(k==='se')this.fx('coin');};
      }
    }
  },
  arm(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    try{
      if(!this.ctx){
        const c=new AC();this.ctx=c;this.music=c.createGain();this.effects=c.createGain();
        this.out=c.createDynamicsCompressor();
        this.out.threshold.value=-16;this.out.ratio.value=7;
        this.music.connect(this.out);this.effects.connect(this.out);this.out.connect(c.destination);
        this.noise=c.createBuffer(1,Math.ceil(c.sampleRate*.24),c.sampleRate);
        const raw=this.noise.getChannelData(0);
        // 音専用の乱数。ゲームのルームコードのシードには影響させない。
        for(let i=0;i<raw.length;i++)raw[i]=Math.random()*2-1;
        this.mix();
        this.loadSamples();
      }
      if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')return this.ctx.resume().catch(()=>{});
      return Promise.resolve();
    }catch{}
  },
  mix(){
    if(!this.music||!this.effects)return;
    const t=this.ctx.currentTime;
    this.music.gain.setTargetAtTime(this.level.bgm*.48,t,.025);
    this.effects.gain.setTargetAtTime(this.level.se*.55,t,.022);
  },
  tone(bus,t,from,to,d,gain,type='triangle'){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.setValueAtTime(from,t);
    if(to!==from)o.frequency.exponentialRampToValueAtTime(to,t+d*.82);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+Math.min(.014,d*.25));
    g.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(g);g.connect(bus);o.start(t);o.stop(t+d+.01);o.onended=()=>{o.disconnect();g.disconnect();};
  },
  noiseHit(bus,t,d,frequency,gain){
    const c=this.ctx,n=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();
    n.buffer=this.noise;f.type='lowpass';f.frequency.value=frequency;
    g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    n.connect(f);f.connect(g);g.connect(bus);n.start(t,0,d);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect();};
  },
  chestPing(i,n,last){
    if(this.ctx?.state!=='running'||this.level.se<=0)return;
    const t=this.ctx.currentTime+.01,bus=this.effects;
    const steps=[0,2,4,7,9,11,12,14,16,19];
    const f=523.25*Math.pow(2,steps[Math.min(i,steps.length-1)]/12);
    this.tone(bus,t,f,f*1.5,.16,.16,'triangle');
    this.tone(bus,t,f*2,f*2,.24,.06,'sine');
    if(last&&n>=3){
      this.noiseHit(bus,t+.02,.2,2200,.2*(n>=5?1.3:1));
      [523.25,659.25,783.99,1046.5].forEach((fr,k)=>this.tone(bus,t+.05+k*.045,fr,fr,n>=5?.6:.4,.12,'triangle'));
    }
  },
  fx(kind,own=true){
    if(this.ctx?.state!=='running'||this.level.se<=0||!FX_TYPES.has(kind))return;
    const t=this.ctx.currentTime+.008, stamp=kind+(own?'1':'0');
    if(t-(this.last.get(stamp)??-1)<(kind==='hit'||kind==='cover'?.075:own?.039:.105))return;
    this.last.set(stamp,t);
    const sample=this.sampleBuf.get(kind);
    if(sample){this.playSample(sample,(own?.9:.34)*(kind==='hit'||kind==='cover'?.8:1));return;}
    const bus=this.effects,v=own?1:.38;
    const hit=(d,h,g)=>this.noiseHit(bus,t,d,h,g*v);
    const note=(from,to,d,g,type='triangle',start=t)=>this.tone(bus,start,from,to,d,g*v,type);
    switch(kind){
      case 'ZONE':hit(.05,4200,.09);note(392,523,.16,.12,'sine');break;
      case 'SUMMON':hit(.09,320,.2);note(110,62,.2,.16);break;
      case 'AR':hit(.074,1770,.23);note(144,76,.084,.17);break;
      case 'SR':hit(.12,1180,.28);note(125,48,.14,.19);break;
      case 'blade':hit(.083,3600,.11);note(740,430,.074,.08,'sine');break;
      case 'enemy':note(185,94,.08,.10);break;
      case 'hit':note(470,209,.053,.11);break;
      case 'cover':hit(.09,790,.17);note(223,142,.055,.10);break;
      case 'reload':hit(.06,3900,.145);note(670,488,.055,.12,'triangle',t+.071);break;
      case 'skill':for(const [i,f] of [392,523,659,784].entries())note(f,f,.17,.15,'triangle',t+i*.052);break;
      case 'card':for(const [i,f] of [523,659,784].entries())note(f,f,.2,.12,'sine',t+i*.12);break;
      case 'over':note(330,186,.31,.14);note(247,116,.44,.13,'triangle',t+.17);break;
      case 'coin':note(720,960,.085,.11);break;
      case 'recruitScan':note(310,520,.23,.13,'sine');note(410,700,.25,.10,'sine',t+.16);break;
      case 'recruitVerify':note(480,580,.20,.10,'sine');note(630,730,.22,.08,'sine',t+.15);break;
      case 'recruitLock':for(const [i,f] of [440,554,740].entries())note(f,f,.25,.09,'triangle',t+i*.082);break;
      case 'recruitPickupLock':for(const [i,f] of [392,587,784,1175].entries())note(f,f,.30,.09,'sine',t+i*.09);break;
      case 'recruitR':note(523,784,.16,.12,'triangle');break;
      case 'recruitSR':for(const [i,f] of [523,659,880].entries())note(f,f,.21,.13,'triangle',t+i*.075);break;
      // ログインボーナス：開いたとき「シャラ〜」、赤丸を描くとき「シャッ」
      case 'loginChime':for(const [i,f] of [1568,2093,2637,3136,2637,3136].entries())note(f,f*1.004,.34,.07,'sine',t+i*.055);hit(.22,7200,.05);break;
      case 'loginPen':hit(.075,5200,.2);note(900,360,.05,.07,'triangle');break;
      case 'recruitSSR':for(const [i,f] of [392,523,659,784,1047,1319].entries())note(f,f,.33,.135,'triangle',t+i*.070);break;
    }
  },
  // BGM・効果音の音源を読み込む。読めなかった音は従来の合成音のまま。
  loadSamples(){
    if(!this.ctx)return;
    const load=(url,store,key)=>{
      if(store.has(key)||this.loading.has(url))return;
      this.loading.add(url);
      fetch(url).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.arrayBuffer();})
        .then(b=>this.ctx.decodeAudioData(b))
        .then(buf=>{store.set(key,buf);})
        .catch(()=>{})
        .finally(()=>this.loading.delete(url));
    };
    for(const k of Object.keys(SE_FILES))load(SE_FILES[k],this.sampleBuf,k);
    for(const k of Object.keys(BGM_FILES))load(BGM_FILES[k],this.bgmBuf,k);
  },
  playSample(buf,gain){
    const c=this.ctx,s=c.createBufferSource(),g=c.createGain();
    s.buffer=buf;g.gain.value=gain;s.connect(g);g.connect(this.effects);
    s.onended=()=>{s.disconnect();g.disconnect();};
    s.start(c.currentTime+.005);
  },
  playBgm(name){
    if(this.bgm?.name===name)return;
    this.stopBgm();
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain();
    src.buffer=this.bgmBuf.get(name);src.loop=true;g.gain.value=.9;
    src.connect(g);g.connect(this.music);
    src.onended=()=>{src.disconnect();g.disconnect();};
    src.start(c.currentTime+.02);
    this.bgm={name,src,g};
  },
  stopBgm(){
    const cur=this.bgm;if(!cur)return;this.bgm=null;
    try{cur.g.gain.setTargetAtTime(0,this.ctx.currentTime,.05);cur.src.stop(this.ctx.currentTime+.25);}catch{}
  },
  tick(mode){
    if(this.ctx?.state!=='running')return;
    const name=mode==='boss'?'boss':mode==='battle'?'battle':'menu';
    if(this.bgmBuf.has(name)){this.playBgm(name);this.mode=null;return;}
    this.stopBgm();
    mode=mode==='boss'?'battle':mode;
    const c=this.ctx,now=c.currentTime;
    if(mode!==this.mode||this.next<now-.1){this.mode=mode;this.next=now+.025;this.step=0;}
    if(this.level.bgm<=0){this.next=now+.03;return;}
    const p=BGM_PATTERNS[mode],hz=n=>440*2**((n-69)/12);
    while(this.next<now+.11){
      const t=this.next,i=this.step++%32,part=Math.floor(i/8),s=i%8,b=this.music;
      if(p.lead[i]){const f=hz(p.lead[i]);this.tone(b,t,f,f,p.beat*.86,.09,'triangle');}
      if(s%2===0){const f=hz(p.arp[part][(s/2)%3]);this.tone(b,t+.022,f,f,p.beat*1.04,.042,'sine');}
      if(s===0||s===4){const n=hz(p.bass[part]);this.tone(b,t,n,n,p.beat*1.9,.09,'triangle');}
      if(mode==='battle'&&(s===0||s===4))this.tone(b,t,108,42,.105,.12,'sine');
      if(mode==='battle'&&s%2===1)this.noiseHit(b,t,.033,4000,.045);
      this.next+=p.beat;
    }
  }
};
function openSoundPanel(open){
  $('audioPanel').hidden=!open;$('audioBtn').setAttribute('aria-expanded',String(open));
  if(open)AUDIO.arm();
}
function setupSound(){
  AUDIO.load();
  $('audioBtn').onclick=()=>openSoundPanel($('audioPanel').hidden);
  $('audioClose').onclick=()=>openSoundPanel(false);
  addEventListener('pointerdown',()=>AUDIO.arm(),{capture:true,passive:true});
  addEventListener('keydown',()=>AUDIO.arm(),{capture:true});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('audioPanel').hidden)openSoundPanel(false);});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&AUDIO.ctx?.state==='running')AUDIO.ctx.suspend().catch(()=>{});
    else if(!document.hidden&&AUDIO.ctx)AUDIO.arm();
  });
}

// 発生番号付きの効果音。ゲストは同じイベントを2度鳴らさない。
function soundEvent(R,k,owner=-1){
  if(!R||!FX_TYPES.has(k))return;
  if(R.online){R.soundEvents.push([++R.soundSeq,k,owner]);if(R.soundEvents.length>18)R.soundEvents.shift();}
  AUDIO.fx(k,owner===0||owner<0&&k!=='enemy');
}
function takeSounds(sounds){
  if(!Array.isArray(sounds)||sounds.length>18)return;
  for(const e of sounds){
    if(!Array.isArray(e)||!Number.isSafeInteger(e[0])||e[0]<=N.soundSeen||!FX_TYPES.has(e[1]))continue;
    N.soundSeen=e[0];AUDIO.fx(e[1],e[2]===N.slot||e[2]<0&&e[1]!=='enemy');
  }
}

// 画面に重ねる玩具風の武器。元の立ち絵はそのまま使う。
const GUN_ART={
 ZONE:{length:12,body:7,tint:'#c9b6f2'},
 SUMMON:{length:14,body:9,tint:'#e8c27a'},
 AR:{length:22,body:15,tint:'#dfac70'},
 SR:{length:25,body:13,tint:'#bfa1e8'}
};
function gunOffset(angle){return {x:Math.cos(angle)*6,y:-15};}
const ACTION_POSES={"up":["assets/images/action-poses/up-0.webp",[[7,2,58,96],[74,2,67,96],[149,2,62,96],[223,2,57,96],[5,102,61,96],[76,102,64,96],[149,102,61,96],[218,102,68,96],[2,202,67,96],[74,202,68,96],[150,202,60,96],[222,202,59,96]]],"fire":["assets/images/action-poses/fire-0.webp",[[3,2,66,96],[74,9,68,89],[146,4,68,94],[218,2,67,96],[2,102,68,96],[74,106,68,92],[146,104,68,94],[218,107,68,91],[2,211,68,87],[74,209,68,89],[147,202,65,96],[218,202,67,96]]],"down":["assets/images/action-poses/down-0.webp",[[4,2,64,96],[74,12,68,86],[146,12,68,86],[218,5,68,93],[5,102,61,96],[74,113,68,85],[146,108,68,90],[218,120,68,78],[2,212,68,86],[74,221,68,77],[148,202,64,96],[220,202,63,96]]],"starter":["assets/images/action-poses/starter-0.webp",[[6,2,60,96],[79,2,58,96],[150,2,59,96],[220,2,64,96],[15,102,41,96],[82,102,52,96],[160,102,40,96],[225,102,53,96],[10,202,51,96],[79,202,58,96],[155,202,50,96],[218,203,68,95]]]};
function unitPose(a){
  if(a.c.wpn==='BLADE')return null;
  if(a.vertical<0)return 'up';
  if(a.vertical>0)return 'down';
  return a.skin?null:'down';
}
const STARTER_POSES={'レイン':0,'ミナ':1,'ヨル':2,'エマ':3};
const POSE_ROSTER=['shizuku','luna','hinata','yukari','kanade','komugi','aoi','midori','yume','koharu','mahiru','iroha'];
const POSE_CACHE={};
const REDRAWN_POSES={"braid":{"up":"assets/images/party-mini/braid-up.webp","down":"assets/images/party-mini/braid-down.webp","fire":"assets/images/party-mini/braid-fire.webp"},"kanade":{"up":"assets/images/redrawn-poses/kanade-up.webp","down":"assets/images/redrawn-poses/kanade-down.webp","fire":"assets/images/redrawn-poses/kanade-fire.webp"},"aoi":{"up":"assets/images/redrawn-poses/aoi-up.webp","down":"assets/images/redrawn-poses/aoi-down.webp","fire":"assets/images/redrawn-poses/aoi-fire.webp"}};
const TSUBASA_POSES={"fire": "assets/images/tsubasa-poses/fire.webp", "up": "assets/images/tsubasa-poses/up.webp", "down": "assets/images/tsubasa-poses/down.webp"};
function poseFrame(a,pose){
  if(!pose)return null;
  const poses=REDRAWN_POSES[a.skin]??(a.skin==='tsubasa'?TSUBASA_POSES:null);
  if(poses){
    const key=a.skin+'-'+pose,src=poses[pose];
    if(!src)return null;
    const img=POSE_CACHE[key]||(POSE_CACHE[key]=Object.assign(new Image(),{src}));
    return img.complete&&img.naturalWidth?{img,x:0,y:0,w:img.naturalWidth,h:img.naturalHeight}:null;
  }
  const student=POSE_ROSTER.indexOf(a.skin);
  const key=student>=0?pose:'starter';
  const i=student>=0?student:['fire','up','down'].indexOf(pose)*4+STARTER_POSES[a.c.name];
  const set=ACTION_POSES[key],rect=set?.[1][i];
  if(!rect)return null;
  const img=POSE_CACHE[key]||(POSE_CACHE[key]=Object.assign(new Image(),{src:set[0]}));
  if(!img.complete||!img.naturalWidth)return null;
  const [x,y,w,h]=rect;
  return {img,x,y,w,h};
}
// Cosmetic silhouettes only: the existing attack ranges and hitboxes are unchanged.
const WEAPON_SHAPES={
  // 範囲魔法：先に丸い宝玉がついた短い杖
  ZONE:{main:[[-8,-2],[10,-2],[12,-1],[12,1],[10,2],[-8,2]],trim:[[-6,-1],[9,-1],[9,0],[-6,0]],parts:[[11,-2,4,4]]},
  // 召喚魔法：呪文の刻まれた石板
  SUMMON:{main:[[-6,-4],[8,-4],[9,0],[8,5],[-6,5],[-7,0]],trim:[[-4,-3],[7,-3],[7,-1],[-4,-1]],parts:[[-3,1,4,3]]},
  AR:{main:[[-11,-5],[-5,-5],[-2,-4],[15,-4],[17,-3],[17,1],[9,1],[10,6],[8,8],[5,4],[5,1],[0,1],[-1,5],[-4,4],[-4,1],[-8,1],[-11,3]],trim:[[-3,-3],[15,-3],[15,-1],[-3,-1]],parts:[[15,-2,7,2],[2,-6,8,2]]},
  SR:{main:[[-12,-5],[-5,-5],[-3,-3],[13,-3],[14,-2],[14,1],[7,1],[6,4],[3,4],[3,1],[-1,1],[-2,5],[-6,4],[-6,0],[-11,2]],trim:[[-3,-2],[11,-2],[11,0],[-3,0]],parts:[[12,-1.6,13,1.8],[0,-7,12,3],[2,-5,2,2],[8,-5,2,2],[22,-2.5,3,3]]}
};
function weaponPoly(p,points,fill,outline){
  p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();
  p.fillStyle=fill;p.fill();
  if(outline){p.strokeStyle='#121722';p.lineWidth=1.15;p.stroke();}
}
function paintWeapon(p,type,flash=0,rarity='R'){
  if(type==='BLADE'){
    const edge=rarity==='SSR'?'#b6edff':rarity==='SR'?'#f5ffe9':'#e1b783';
    p.fillStyle='#352b2e';p.fillRect(0,-2,10,4);
    p.fillStyle=rarity==='SSR'?'#bbcdef':'#d6ad62';p.fillRect(9,-5,2,10);
    weaponPoly(p,[[11,-3],[28,-3],[32,0],[27,2],[11,3]],edge,true);
    return;
  }
  const spec=GUN_ART[type],shape=WEAPON_SHAPES[type];if(!spec||!shape)return;
  weaponPoly(p,shape.main,'#27384b',true);
  weaponPoly(p,shape.trim,spec.tint,false);
  for(const bit of shape.parts){p.fillStyle='#c5d2e2';p.fillRect(...bit);}
  if(flash>0){
    p.save();p.translate(spec.length,-1.2);p.globalAlpha=Math.min(1,flash/.07);
    weaponPoly(p,[[0,0],[5,-3.4],[9,-.5],[6,.7],[4,2.4]],'#ffc871',false);
    p.fillStyle='#fff4c7';p.fillRect(.5,-1.1,4,2);p.restore();
  }
}
// Selected purely from the rendered aim angle; movement and projectiles are unchanged.
const FIRE_RECTS={"shizuku":[[31,5,54,90,170,35,182,301],[146,5,55,90,96,145,186,305],[254,5,72,90,4,113,242,303],[371,5,69,90,223,114,232,304]],"mahiru":[[31,103,54,90,179,40,188,315],[147,103,53,90,108,170,190,324],[255,103,69,90,6,141,249,324],[372,103,67,90,233,141,242,324]],"yume":[[30,201,56,90,195,48,202,325],[141,201,65,90,119,164,234,322],[252,201,76,90,9,139,274,324],[368,201,76,90,269,139,272,324]],"hinata":[[29,299,58,90,183,17,193,299],[144,299,60,90,98,158,199,301],[251,299,78,90,8,127,266,305],[368,299,76,90,253,127,255,303]],"yukari":[[31,397,53,90,169,8,178,304],[147,397,54,90,96,151,184,306],[250,397,79,90,6,136,268,305],[368,397,75,90,245,127,252,304]],"koharu":[[28,495,59,90,191,10,203,309],[141,495,66,90,119,158,226,307],[247,495,85,90,6,126,292,309],[364,495,84,90,282,129,288,310]],"luna":[[30,593,56,90,175,7,198,318],[142,593,64,90,127,263,228,320],[236,593,108,90,6,160,380,317],[353,593,105,90,367,152,375,320]],"aoi":[[32,691,52,90,175,7,185,318],[146,691,55,90,97,259,191,313],[238,691,103,90,6,145,353,308],[354,691,103,90,348,142,354,310]],"iroha":[[32,789,52,90,174,4,185,318],[147,789,54,90,93,280,188,312],[240,789,99,90,6,158,341,310],[353,789,105,90,351,155,358,307]]};
let directionalFireAtlas;
function firingDirection(angle){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  return Math.abs(dy)>Math.abs(dx)?dy<0?0:1:dx<0?2:3;
}
// ふぶき（braid）は、撃つ方向を向いた立ち絵に切り替える（上＝後ろ姿、下＝前で撃つ、右・左＝氷を放つ）。
// 左は右の絵を反転して使う。当たり判定は変えない。
// 戦闘中の絵は、待機中と同じミニキャラを使う（立ち絵は使わない・v0.7.282）
const BRAID_FIRE={
  0:{src:'assets/images/party-mini/braid-up.webp?v=0.7.282',mx:.5,my:.3},
  1:{src:'assets/images/party-mini/braid-down.webp?v=0.7.282',mx:.5,my:.6},
  2:{src:'assets/images/party-mini/braid-fire-left.webp?v=0.7.282',mx:.12,my:.5},
  3:{src:'assets/images/party-mini/braid-fire.webp?v=0.7.282',mx:.9,my:.5}
};
function braidFireFrame(a){
  if(!(a.flash>0)||a.c.wpn==='BLADE')return null;
  const d=BRAID_FIRE[firingDirection(a.gunAngle??-Math.PI/2)];
  const img=POSE_CACHE['braid-fire-'+d.src]||(POSE_CACHE['braid-fire-'+d.src]=Object.assign(new Image(),{src:d.src}));
  if(!img.complete||!img.naturalWidth)return null;
  return {img,x:0,y:0,w:img.naturalWidth,h:img.naturalHeight,mx:d.mx,my:d.my};
}
// ふぶき（braid）の待機・移動中の絵も、ミニキャラ（出撃枠と同じ front）を使う（立ち絵は使わない）
const BRAID_IDLE_SRC='assets/images/fubuki-mini/front.webp';
function braidIdleFrame(a){
  if(a.skin!=='braid')return null;
  const img=POSE_CACHE['braid-idle']||(POSE_CACHE['braid-idle']=Object.assign(new Image(),{src:BRAID_IDLE_SRC}));
  if(!img.complete||!img.naturalWidth)return null;
  return {img,x:0,y:0,w:img.naturalWidth,h:img.naturalHeight,mx:.5,my:.5};
}
function firingFrame(a){
  if(a.skin==='braid')return braidFireFrame(a);
  const frames=FIRE_RECTS[a.skin];
  if(!frames||a.c.wpn==='BLADE')return null;
  if(!directionalFireAtlas){
    directionalFireAtlas=new Image();directionalFireAtlas.decoding='async';
    directionalFireAtlas.src='assets/battle/fire-directions.webp';
  }
  if(!(a.flash>0)||!directionalFireAtlas.complete||!directionalFireAtlas.naturalWidth)return null;
  const [x,y,w,h,mx,my,srcW,srcH]=frames[firingDirection(a.gunAngle??-Math.PI/2)];
  return {img:directionalFireAtlas,x,y,w,h,mx:mx/srcW,my:my/srcH};
}
function drawSpriteFlash(a,x,y){
  if(!(a.flash>.075))return;
  const angle=Number.isFinite(a.gunAngle)?a.gunAngle:-Math.PI/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=.82;
  weaponPoly(ctx,[[0,0],[3,-2.4],[7,-2],[4,.35],[6,2],[1,1.45]],shotColor(a.c.element,'#ffc871'),false);
  ctx.fillStyle='#fffdf0';ctx.fillRect(1,-.5,2,1);ctx.restore();
}
function drawWeapon(a,bob=0){
  const angle=Number.isFinite(a.gunAngle)?a.gunAngle:-1.3;
  const blade=a.c.wpn==='BLADE',grip=blade?{x:0,y:-13}:gunOffset(angle);
  const recoil=!blade&&a.flash>0?Math.min(2,a.flash*15):0;
  ctx.save();ctx.translate(a.x+grip.x,a.y+grip.y+bob);ctx.rotate(angle);
  if(Math.cos(angle)<0)ctx.scale(1,-1);
  ctx.translate(-recoil,0);paintWeapon(ctx,a.c.wpn,a.flash,a.c.rar);ctx.restore();
}

// Four-direction layered fallback also supports rifles without a dedicated atlas.
function drawLayeredShot(a,direction){
  const angle=Number.isFinite(a.gunAngle)?a.gunAngle:-Math.PI/2;
  const vertical=direction<2,sign=direction===2?-1:1;
  const x=direction===0?8:direction===1?0:sign*8;
  const y=direction===0?-29:direction===1?-22:-22;
  ctx.save();ctx.translate(a.x+x,a.y+y);ctx.rotate(angle);
  if(Math.cos(angle)<0)ctx.scale(1,-1);
  const shrink=vertical?(direction===0?.78:.53):.9;
  ctx.scale(shrink,.88);ctx.translate(-Math.min(2,a.flash*11),0);
  paintWeapon(ctx,a.c.wpn,a.flash,a.c.rar);
  if(direction!==0){
    ctx.fillStyle='#f1c5a2';ctx.strokeStyle='#211f33';ctx.lineWidth=.8;
    for(const [x,y] of [[0,3],[10,2]]){
      ctx.beginPath();ctx.ellipse(x,y,2.5,2.2,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
  }
  ctx.restore();
}
function makeRun(groups,online=false,stage=null){
  const remoteGear=Object.fromEntries(groups.filter(g=>g.gear).map(g=>[g.slot,g.gear]));
  const lineup=groups.flatMap(({slot,team,levels,trained,promo})=>team.map(name=>({name,slot,skin:skinOf(charOf(name)),level:validLimit(levels?.[name]),studentLevel:studentLevelOf(trained?.[name]),promoted:slot!==CPU_OWNER&&promo===name&&!!validPromotion(name)})));
  const n=lineup.length;
  const bc=spawnCenterFor(stage);
  const allies=lineup.map(({name,slot,skin,level,studentLevel,promoted},i)=>{
    const c=charOf(name),maxHp=limitHP(c,level,promoted,studentLevel)*equipMul(c.name,'hp',slot,remoteGear);
    return{c,skin,level,studentLevel,promoted,rar:unitRarity(c,promoted,level),idx:i,owner:slot,x:bc.x+(i-(n-1)/2)*Math.min(spacingFor(n),40),y:bc.y,hp:maxHp,maxHp,skillCd:SKILL_COOLDOWN,guard:0,guardMul:1,boost:0,boostMul:1,gunAngle:-1.3,flash:0,vertical:0,
      fireCd:Math.min(i,5)*0.15,dead:false,};
  });
  return{
    allies,online,stage,remoteGear,won:false,reward:null,breachCount:0,phase:1,phaseT:0,need:0,kills:0,total:0,coins:0,t:0,
    enemies:[],bullets:[],enemyShots:[],cover:makeCover(),pops:[],blastImpacts:[],zones:[],golems:[],spawnCd:0,spawned:0,paused:false,over:false,cardCursor:0,soundSeq:0,soundEvents:[],
    controlled:Array.from({length:COOP_SLOTS},(_,slot)=>allies.find(a=>a.owner===slot)?.idx??-1),
    autoMove:Array(COOP_SLOTS).fill(false),autoSkill:Array(COOP_SLOTS).fill(false),
    moves:Array(COOP_SLOTS).fill(null),aim:Array(COOP_SLOTS).fill(null),lastPoint:Array(COOP_SLOTS).fill(null),
    upgradeLevels:{},cardLevelsBy:{},weaponLevels:{},weaponCd:{},level:1,xp:0,cardPending:[],cardPicks:{},stBy:{},charLv:{}
  };
}
function startMission(){
  const stage=campaignStage(selectedMission),team=netParty(party);
  if(!stage||campaignIndex(stage.id)>campaignSave.cleared||!team.length||run||N.mode||!spendSortieStamina(stage))return;
  reseed('mission-'+stage.id);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('campaignOv').classList.remove('show');$('campRetreat').textContent='撤退して作戦一覧へ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
function pop(x,y,t,c){run.pops.push({x,y,t,c,life:0.8});}

// 戦闘中のレベルに必要な経験値。敵が増えて倒す数が増えたぶん、上がりにくいように2倍にしている。
function xpNeed(level){return 12+12*level;}
function hasPicked(R,slot){return Object.prototype.hasOwnProperty.call(R.cardPicks||{},slot);}
function sanitizePicks(o){
  const out={};
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const s=Number(k);
    if(Number.isInteger(s)&&s>=0&&s<COOP_SLOTS&&Number.isInteger(v)&&(v===HEAL_PICK||v===CHAR_PICK||isEvolvePick(v)||(CARDS[v]&&!CARDS[v].retired)))out[s]=v;
  }
  return out;
}
function sanitizeCharLv(o){
  const out={};
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const slot=Number(k),lv=Number(v);
    if(Number.isInteger(slot)&&slot>=0&&slot<COOP_SLOTS&&Number.isInteger(lv)&&lv>=1&&lv<=UPGRADE_MAX_LEVEL)out[slot]=lv;
  }
  return out;
}
function sanitizeStBy(o){
  const out={};
  const num=(x,d)=>Number.isFinite(x)?x:d;
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const s=Number(k);
    if(!Number.isInteger(s)||s<0||s>=COOP_SLOTS||!v||typeof v!=='object')continue;
    out[s]={dmgMul:num(v.dmgMul,1),rateMul:num(v.rateMul,1),rangeAdd:num(v.rangeAdd,0),moveMul:num(v.moveMul,1),pierce:v.pierce===true,splash:num(v.splash,0),areaMul:num(v.areaMul,1),durMul:num(v.durMul,1)};
  }
  return out;
}
// ゲストの動きをなめらかにする：ホストの送信は約10回/秒なので、受け取った位置へ毎フレーム少しずつ寄せる。
// 前の画面と近い位置にいる味方・敵は、前に表示していた位置から寄せ始める（とびが出ないように）。
function smoothUnits(prev,next){
  const near=(p,n)=>Math.hypot(p.x-n.x,p.y-n.y)<120;
  for(const n of next.allies){
    const tx=n.x,ty=n.y;n.tx=tx;n.ty=ty;
    const p=prev?.allies.find(a=>a.idx===n.idx);
    if(p&&near(p,n)){n.x=p.x;n.y=p.y;}
  }
  for(const [i,n] of next.enemies.entries()){
    const tx=n.x,ty=n.y;n.tx=tx;n.ty=ty;
    const p=prev?.enemies[i];
    if(p&&p.type===n.type&&near(p,n)){n.x=p.x;n.y=p.y;}
  }
}
function stepUnits(R,dt){
  const k=1-Math.exp(-dt*14);
  for(const u of [...(R.allies||[]),...(R.enemies||[])]){
    if(u.tx===undefined)continue;
    u.x+=(u.tx-u.x)*k;u.y+=(u.ty-u.y)*k;
  }
}
// 各プレイヤーが持つ強化カードのLv（スロット → カードID → Lv）。ゲストの左上の表示に使う。
function sanitizeCardLevelsBy(o){
  const out={};
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const s=Number(k);
    if(!Number.isInteger(s)||s<0||s>=COOP_SLOTS||!v||typeof v!=='object')continue;
    out[s]={};
    for(const [id,lv] of Object.entries(v)){
      const i=Number(id);
      if(Number.isInteger(i)&&CARDS[i]&&!CARDS[i].retired&&Number.isInteger(lv)&&lv>0&&lv<=UPGRADE_MAX_LEVEL)out[s][i]=lv;
    }
  }
  return out;
}
function sanitizeCardIdsBy(o){
  const out={};
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const s=Number(k);
    if(!Number.isInteger(s)||s<0||s>=COOP_SLOTS||!Array.isArray(v))continue;
    out[s]=v.filter(i=>Number.isInteger(i)&&(i===CHAR_PICK||isEvolvePick(i)||(CARDS[i]&&!CARDS[i].retired))).slice(0,3);
  }
  return out;
}
function sanitizeWeapons(o){
  const out={};
  if(o&&typeof o==='object')for(const [slot,mine] of Object.entries(o)){
    const s=Number(slot);
    if(!Number.isInteger(s)||s<0||s>=COOP_SLOTS||!mine||typeof mine!=='object')continue;
    out[s]={};
    for(const [id,lv] of Object.entries(mine))if(EXTRA_WEAPONS[id]&&Number.isInteger(lv)&&lv>0&&lv<=UPGRADE_MAX_LEVEL)out[s][id]=lv;
  }
  return out;
}
// レベルアップ。全員が同時に止まり、各自1枚ずつ選ぶ。
function offerCards(){
  run.paused=true;run.moves.fill(null);run.aim.fill(null);soundEvent(run,'card');
  run.cardPending=run.online?N.activeSlots():[0];
  run.cardPicks={};
  run.cardIdsBy={};
  for(const s of run.cardPending)run.cardIdsBy[s]=drawUpgradeCards(run,s);
  renderCards();if(run.online)N.snapshot();
}
function levelUp(R){R.xp-=xpNeed(R.level);R.level++;tutorialHint(R,'level');offerCards();}
// 取った強化をプレイヤーごとに記録する（上限Lv3もこの人ごと）。
function bumpCard(R,slot,id){
  const mine=(R.cardLevelsBy[slot]??={});
  mine[id]=(mine[id]??0)+1;
  R.upgradeLevels[id]=(R.upgradeLevels[id]??0)+1;
}
// フェーズ終わりの宝箱。強化される人をランダムに選び、その人が持つ武器・強化カードのレベルを上げる。
// 確率で1・3・5回。
// 宝箱の強化先の候補（その人がまだ上げられるもの）
function chestOptionsFor(R,slot){
  const own=Object.keys(R.cardLevelsBy[slot]??{}).map(Number).filter(i=>CARDS[i]&&!CARDS[i].retired&&(R.cardLevelsBy[slot][i]??0)<UPGRADE_MAX_LEVEL);
  let ids=own;
  if(!ids.length)ids=CARDS.map((c,i)=>i).filter(i=>!CARDS[i].retired&&!CARDS[i].weapon&&!CARDS[i].heal&&(!CARDS[i].available||CARDS[i].available(R,slot))&&(R.cardLevelsBy[slot]?.[i]??0)<UPGRADE_MAX_LEVEL);
  const opts=ids.slice();
  if(charLvOf(R,slot)<UPGRADE_MAX_LEVEL)opts.push('char');
  return opts;
}
// 宝箱：まずプレイヤーを1人選び、その人だけを強化する（確率で1・3・5回）。
function phaseChest(R){
  const roll=rnd(),count=roll<.6?1:roll<.9?3:5,items=[];
  const slots=R.online?N.activeSlots():[0];
  const candidates=slots.filter(s=>chestOptionsFor(R,s).length);
  const pool=candidates.length?candidates:slots;
  const slot=pool[Math.floor(rnd()*pool.length)],who=chestOwnerName(R,slot);
  R.chestPick={slot};
  for(let n=0;n<count;n++){
    const opts=chestOptionsFor(R,slot);
    if(!opts.length){
      // 強化できるものがないときは、代わりに10コイン。コインは参加している全員が受け取る（showChestReport で各自に入れる）。
      items.push({who,name:`強化できるものがなかったので ${CHEST_COIN_FALLBACK}コイン（全員）`,from:null,to:null,coin:true});
      continue;
    }
    const pick=opts[Math.floor(rnd()*opts.length)];
    if(pick==='char'){const from=charLvOf(R,slot);R.charLv??={};R.charLv[slot]=from+1;const pn=charOwnerOf(R,slot).passive.name;items.push({who,name:'固有：'+pn,from,to:from+1,desc:`${pn}が強化されます`});}
    else{const from=R.cardLevelsBy[slot]?.[pick]??0;CARDS[pick].f(R,slot);bumpCard(R,slot,pick);items.push({who,name:CARDS[pick].t,from,to:from+1,desc:CARDS[pick].d});}
  }
  pop(W/2,TY()-80,count>1?`宝箱！強化 ×${count}`:'強化','#ffe09a');
  return items;
}
// 宝箱の結果表示（何が何Lvになったか）。表示中は時間を止める。
// 宝箱で選ばれた人の表示名は、キャラ名ではなくその人のプレイヤー名にする。
const chestOwnerName=(R,slot)=>{
  if(!R.online||slot===N.slot)return N.name();
  return N.roster?.find(p=>p.slot===slot)?.name||'味方';
};
function sanitizeChest(c){
  if(!c||typeof c!=='object'||!Array.isArray(c.items))return null;
  return {phase:Number.isInteger(c.phase)?c.phase:0,items:c.items.slice(0,20).map(x=>({who:String(x?.who??'').slice(0,20),name:String(x?.name??'').slice(0,40),coin:x?.coin===true,from:x?.from===null?null:Number.isInteger(x?.from)?x.from:0,to:x?.from===null?null:Number.isInteger(x?.to)?x.to:0,desc:String(x?.desc??'').slice(0,80)}))};
}
function openChestReport(R,items){
  R.paused=true;
  tutorialHint(R,'chest');
  R.chestReport={phase:R.phase,items};
  showChestReport(R);
  if(R.online)N.snapshot();
}
// 宝箱の演出：箱が揺れて開き、火花と光が飛び、強化が1つずつ飛び出してLvが跳ねる。
// 強化の演出：強化が1つずつ上から叩き込まれ、そのたびに音程が上がる。3連以上はラッシュ、5連は大ラッシュ。
const CHEST_COIN_FALLBACK=10;
const CHEST_ROULETTE_S=1.2,CHEST_FLASH_AT=.35,CHEST_ITEM_GAP=.42;
let chestToken=null;
function showChestReport(R){
  const r=R.chestReport;if(!r)return;
  const n=r.items.length,token={};chestToken=token;
  // 強化できなかった分のコインを、この画面を見ている人それぞれに入れる（同じ宝箱では1回だけ）
  const coinItems=r.items.filter(it=>it.coin).length;
  if(coinItems&&R.coinGrantedPhase!==r.phase){R.coinGrantedPhase=r.phase;coins+=coinItems*CHEST_COIN_FALLBACK;save();}
  const ov=$('chestOv');
  ov.classList.toggle('rush',n>=3);ov.classList.toggle('mega',n>=5);
  $('chestTitle').textContent=`フェーズ ${r.phase} 終了！`;
  const banner=$('chestBanner');
  banner.classList.remove('show');
  banner.textContent='';
  const list=$('chestList');list.replaceChildren();
  const items=n?r.items:[{who:'',name:'強化できるものがありませんでした',from:null,to:null}];
  const hitAt=i=>CHEST_ROULETTE_S+CHEST_FLASH_AT+i*CHEST_ITEM_GAP;
  items.forEach((it,i)=>{
    const li=document.createElement('li');
    li.style.animationDelay=`${hitAt(i)}s`;
    if(it.from===null)li.textContent=it.name;
    else{
      if(it.to>=UPGRADE_MAX_LEVEL)li.classList.add('hi');
      const lv=document.createElement('span');lv.className='lvup';lv.textContent=`Lv.${it.from} → ${it.to}`;
      lv.style.animationDelay=`${hitAt(i)+.12}s`;
      li.append(`${it.who}：${it.name}　`,lv);
      if(it.desc){const d=document.createElement('small');d.className='chest-desc';d.textContent=it.desc;li.append(d);}
    }
    list.appendChild(li);
  });
  if(n){
    const winner=items[0].who;
    const names=[...new Set(R.online?N.activeSlots().map(sl=>chestOwnerName(R,sl)):[N.name()])];
    // 1) プレイヤー名がぐるぐる回って、選ばれた人で止まる
    // 回る音（名前の切り替え）は最初は速く、だんだん遅くなる
    const ticks=names.length>1?14:0;
    for(let k=0;k<ticks;k++){
      const x=(k+1)/ticks,at=CHEST_ROULETTE_S*(1-(1-x)*(1-x));
      setTimeout(()=>{if(chestToken===token)banner.textContent=names[k%names.length];},at*1000);
    }
    setTimeout(()=>{
      if(chestToken!==token)return;
      banner.textContent=`${winner} が強化！`;
      banner.classList.remove('show');void banner.offsetWidth;banner.classList.add('show');
    },CHEST_ROULETTE_S*1000);
    items.forEach((_,i)=>setTimeout(()=>{if(chestToken===token)chestHitFx(i,n,i===n-1);},hitAt(i)*1000));
    if(n>=3)setTimeout(()=>{if(chestToken===token){banner.textContent=n>=5?'大強化ラッシュ！！':`強化ラッシュ ×${n}`;banner.classList.remove('show');void banner.offsetWidth;banner.classList.add('show');}},hitAt(0)*1000);
  }
  const host=!R.online||N.role==='host';
  const btnAt=hitAt(items.length)+.3;
  const next=$('chestNext');next.hidden=!host;$('chestWait').hidden=host;
  next.classList.remove('fade-late');void next.offsetWidth;next.style.animationDelay=`${btnAt}s`;next.classList.add('fade-late');
  ov.classList.remove('show');void ov.offsetWidth;
  ov.classList.add('show');
}
// 1回の強化ごとの衝撃：火花・閃光・画面の揺れ・音
function chestHitFx(i,n,last){
  const sparks=$('chestSparks');
  for(let k=0;k<(n>=5?26:16);k++){
    const s=document.createElement('span');s.className='chest-spark';
    const a=Math.random()*Math.PI*2,dist=90+Math.random()*(n>=5?170:120);
    s.style.setProperty('--x',`${Math.cos(a)*dist}px`);s.style.setProperty('--y',`${Math.sin(a)*dist-30}px`);
    sparks.appendChild(s);
    setTimeout(()=>s.remove(),1000);
  }
  const flash=$('chestFlash');flash.classList.remove('burst');void flash.offsetWidth;flash.classList.add('burst');
  const panel=$('chestPanel');panel.classList.remove('hit');void panel.offsetWidth;panel.classList.add('hit');
  AUDIO.chestPing(i,n,last);
}
function closeChestReport(){
  if(!run?.chestReport)return;
  chestToken=null;
  run.chestReport=null;run.paused=false;
  $('chestOv').classList.remove('show');
  advancePhase(run);
}
$('chestNext').onclick=closeChestReport;
function advancePhase(R){
  R.phase++;R.phaseT=0;R.kills=0;R.spawned=0;
  save();if(R.online)N.snapshot();
}
function applyPicks(){
  for(const slot of run.cardPending){
    const id=run.cardPicks[slot];
    if(id===undefined)continue;
    if(id===HEAL_PICK){healOwnAllies(run,slot);continue;}
    if(id===CHAR_PICK){applyChar(run,slot);continue;}
    if(isEvolvePick(id)){evolveWeapon(run,slot,EVOLVE_PICK_BASE-id);continue;}
    CARDS[id].f(run,slot);bumpCard(run,slot,id);
  }
  run.cardPending=[];run.cardPicks={};run.paused=false;stopCardTimer();
  save();$('cardOv').classList.remove('show');
  if(run.online)N.snapshot();
}
function dropCardSlot(slot){
  run.cardPending=run.cardPending.filter(s=>s!==slot);delete run.cardPicks[slot];
  if(!run.cardPending.length||run.cardPending.every(s=>hasPicked(run,s)))applyPicks();
  else{renderCards();N.snapshot();}
}
// 取った強化を画面に並べる。同じ強化を重ねるほど光が強くなる。
// 左上のアイコン並び。武器・固有・強化を、取った数つきのアイコンで並べる（自分の分だけ）。
const WEAPON_TILE_NAMES={DAGGER:{t:'ダガー',c:'#d9c27a'},SG:{t:'散弾',c:'#ffb08a'},MISSILE:{t:'爆発魔法',c:'#c9a6ff'}};
function weaponTileOf(id){
  if(WEAPON_TILE_NAMES[id])return WEAPON_TILE_NAMES[id];
  if(id.endsWith('+'))return {t:EXTRA_WEAPONS[id]?.name??id,c:'#ffd36b'};
  const b=WEAPONS[id];
  return b?{t:b.short,c:b.color}:{t:id,c:'#8ddcff'};
}
// 初期武器（キャラの武器）の所持者は、その味方の持ち主の分だけ
function baseWeaponsOf(R,slot){
  return [...new Set((R.allies??[]).filter(a=>a.owner===slot&&a.c?.wpn).map(a=>a.c.wpn))];
}
function iconKeyOfWeapon(id){return id==='MAGIC'?'MISSILE':id.replace(/\+$/,'');}
function strapTile(inner,title,color,count=null,cls=''){
  const el=document.createElement('span');
  el.className='wtile'+(cls?' '+cls:'');el.style.setProperty('--u',color);el.title=title;
  el.innerHTML=inner+(count!==null?`<em>×${count}</em>`:'');
  return el;
}
function renderUpgradeStrip(){
  // 表示は自分の分だけ（協力中は他のプレイヤーの分を足さない）
  const meSlot=N.role==='guest'?N.slot:0;
  if(!run){$('upgradeStrip').replaceChildren();return;}
  const tiles=[strapTile(`<span>Lv${run.level}</span>`,`レベル ${run.level}｜経験値 ${run.xp}/${xpNeed(run.level)}`,'#e8eef9',null,'lv')];
  // 武器も強化カードと同じアイコンで、×の数で出す（文字のタイルは出さない）
  // 最初から持っている武器（キャラ固有の武器）も先頭に出す
  for(const id of baseWeaponsOf(run,meSlot)){
    const w=weaponTileOf(id);
    tiles.push(strapTile(upgradeIconSvg(iconKeyOfWeapon(id)),`${w.t}｜初期装備`,w.c,null,'base'));
  }
  const cc=charCardOf(run,meSlot),lvUp=charLvOf(run,meSlot)-1;
  if(cc&&lvUp>0)tiles.push(strapTile(upgradeIconSvg('star'),`${cc.t}｜Lv${lvUp}`,'#ffd36b',lvUp,'char'));
  for(const [id,lv] of Object.entries(run.cardLevelsBy?.[meSlot]??{})){
    const c=CARDS[id];
    if(!c||!(lv>0))continue;
    tiles.push(strapTile(upgradeIconSvg(upgradeIconKey(c)),`${c.t}｜Lv${lv}`,upgradeIconColor(c),lv));
  }
  // 経験値バー（画面の一番上）：左から溜まって、いっぱいになるとレベルアップ（強化カードが出る）
  const need=xpNeed(run.level);
  $('xpFill').style.width=Math.max(0,Math.min(100,run.xp/need*100))+'%';
  $('xpBar').hidden=false;$('xpBar').title=`経験値 ${Math.floor(run.xp)}/${need}`;
  $('upgradeStrip').replaceChildren(...tiles);
}
// 戦闘メニュー：取った武器・強化・レベルを一覧で見る（開いている間は戦闘を止める）
let battleMenuOpen=false;
function menuRow(name,value,color){
  const row=document.createElement('div');row.className='bm-row';
  const n=document.createElement('span');n.textContent=name;n.style.color=color;
  const v=document.createElement('small');v.textContent=value;
  row.append(n,v);return row;
}
function menuHead(text){const h=document.createElement('h3');h.textContent=text;return h;}
function renderBattleMenu(){
  const R=run,meSlot=N.role==='guest'?N.slot:0,body=$('battleMenuBody');
  if(!R){body.replaceChildren();return;}
  const out=[menuHead('レベル'),menuRow('プレイヤーLv',`Lv.${R.level}｜経験値 ${R.xp}/${xpNeed(R.level)}`,'#e8eef9')];
  const bases=baseWeaponsOf(R,meSlot);
  const weapons=Object.entries(R.weaponLevels?.[meSlot]??{}).filter(([,lv])=>lv>0);
  out.push(menuHead('武器'));
  if(!bases.length&&!weapons.length)out.push(menuRow('まだありません','',''));
  for(const id of bases){
    const w=weaponTileOf(id),lv=R.weaponLevels?.[meSlot]?.[id]??0;
    out.push(menuRow(w.t,lv>0?`初期装備＋Lv${lv}`:'初期装備',w.c));
  }
  for(const [id,lv] of weapons){
    if(bases.includes(id))continue;
    const w=weaponTileOf(id);out.push(menuRow(w.t,`Lv${lv}`,w.c));
  }
  const cc=charCardOf(R,meSlot),lvUp=charLvOf(R,meSlot)-1;
  out.push(menuHead('キャラ固有'));
  out.push(cc&&lvUp>0?menuRow(cc.t,`Lv${lvUp}`,'#ffd36b'):menuRow('まだ強化していません','',''));
  const cards=Object.entries(R.cardLevelsBy?.[meSlot]??{}).filter(([id,lv])=>CARDS[id]&&lv>0);
  out.push(menuHead('強化'));
  if(!cards.length)out.push(menuRow('まだありません','',''));
  for(const [id,lv] of cards.sort((a,b)=>b[1]-a[1]))out.push(menuRow(CARDS[id].t,`Lv${lv}`,'#bfe6ff'));
  // 操作：音量と撤退は戦闘メニューの中から行う
  out.push(menuHead('操作'));
  const sound=document.createElement('button');
  sound.type='button';sound.className='chip bm-action';sound.textContent='音量';
  sound.onclick=()=>{toggleBattleMenu(false);openSoundPanel(true);};
  out.push(sound);
  const retreat=$('campRetreat');
  if(!retreat.hidden&&!R.online){
    const quit=document.createElement('button');
    quit.type='button';quit.className='chip bm-action';quit.textContent=retreat.textContent;
    quit.onclick=()=>{toggleBattleMenu(false);retreat.click();};
    out.push(quit);
  }
  body.replaceChildren(...out);
}
function toggleBattleMenu(open=!battleMenuOpen){
  battleMenuOpen=open;
  $('battleMenu').hidden=!open;
  if(open)renderBattleMenu();
}
function sanitizeUpgrades(o){
  const out={};
  if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    const i=Number(k);
    if(Number.isInteger(i)&&CARDS[i]&&!CARDS[i].retired&&Number.isInteger(v)&&v>0&&v<=999)out[i]=v;
  }
  return out;
}
// 協力プレイでは、選択画面に制限時間を付ける。時間切れは3枚からランダムに自動選択。
const CARD_TIME_LIMIT_MS=15000;
let cardTimer=null;
function stopCardTimer(){if(cardTimer){clearInterval(cardTimer);cardTimer=null;}$('cardTimer').textContent='';}
function startCardTimer(own){
  stopCardTimer();
  if(!own||!run?.online)return;
  const end=Date.now()+CARD_TIME_LIMIT_MS;
  const tick=()=>{
    if(!run||!run.paused||!$('cardOv').classList.contains('show')){stopCardTimer();return;}
    const left=Math.max(0,Math.ceil((end-Date.now())/1000));
    $('cardTimer').textContent=`残り ${left} 秒。時間切れになると自動で選ばれます`;
    if(left>0)return;
    stopCardTimer();
    const picks=[...$('cards').querySelectorAll('button.card:not([disabled])')];
    if(picks.length)picks[Math.floor(Math.random()*picks.length)].click();
  };
  tick();cardTimer=setInterval(tick,250);
}
// AUTO（移動と射撃）がオンのときは、強化を自動で選ぶ。
// 武器の枠がまだ空いている間は、まだ持っていない武器のカードを優先し、枠が埋まったらランダムに選ぶ。
// ヒールは、ほかに選べるものがないときだけ使う。
let autoPickKey=null;
function autoPickCard(){
  if(!run?.paused||run.over||!$('cardOv').classList.contains('show'))return;
  const me=N.role==='guest'?N.slot:0;
  if(!run.autoMove?.[me]||!run.cardPending?.includes(me)||hasPicked(run,me))return;
  const offer=run.cardIdsBy?.[me]??[];
  const key=run.phase+'|'+offer.join(',');
  if(autoPickKey===key)return;
  const ok=offer.filter(id=>id===CHAR_PICK||isEvolvePick(id)||(CARDS[id]&&(!CARDS[id].weapon||weaponAvailableFor(run,CARDS[id].weapon,me))));
  if(!ok.length&&!offer.includes(HEAL_PICK))return;
  const base=baseWeaponIdsOf(run,me);
  const newWeapon=ok.filter(id=>{const w=CARDS[id]?.weapon;return w&&!base.includes(w)&&!(run.weaponLevels?.[me]?.[w]>0);});
  const pool=newWeapon.length?newWeapon:ok.length?ok:[HEAL_PICK];
  autoPickKey=key;
  pickOption(pool[Math.floor(Math.random()*pool.length)]);
}
function renderCards(){
  stopCardTimer();
  const me=N.role==='guest'?N.slot:0, pending=run.cardPending||[];
  const own=pending.includes(me)&&!hasPicked(run,me);
  const picked=pending.filter(s=>hasPicked(run,s)).length;
  $('cardTitle').textContent=own?`レベルアップ！ Lv.${run.level} 強化を1つ選んでください`:`選択中…（${picked}/${pending.length}人）`;
  showCampaignRadio();
  const milestone=run.challenge&&CHALLENGE_PRIZES.find(p=>p.phase===run.phase);
  $('challengeCardNote').textContent=run.challenge?`フェーズ ${run.phase} / ${CHALLENGE_PHASES.length} クリア`+
    (milestone?(run.challenge.awards.includes(run.phase)?`｜報酬：${milestone.coins}コイン`:'｜今月の報酬は受取済み'):''):`フェーズ ${run.phase} / ${wavesFor(run.stage).length} クリア`;
  const box=$('cards');box.innerHTML='';
  const phase=run.phase;
  for(const id of (run.cardIdsBy?.[me]??[])){
    const c=cardOf(run,me,id),b=document.createElement('button');
    if(!c)continue;
    b.className='card'+(c.char?' char-card':'')+(c.evolve?' evolve-card':'');b.disabled=!own||!!(c.weapon&&!weaponAvailableFor(run,c.weapon,me));
    b.setAttribute('aria-label',c.t+'。'+c.d);
    const lv=id===CHAR_PICK?charLvOf(run,me)-1:isEvolvePick(id)?0:(run.cardLevelsBy?.[me]?.[id]??0);
    const ic=c.char?'#ffd36b':c.evolve?'#ff3b3b':upgradeIconColor(c);
    b.style.setProperty('--ic',ic);
    const power=c.weapon?`<em class="cu-power">攻撃力 ${weaponPowerAt(c.weapon,lv)||'なし'} → ${weaponPowerAt(c.weapon,lv+1)}</em>`:'';
    b.innerHTML=`<span class="cu-icon">${upgradeIconSvg(upgradeIconKey(c))}</span><span class="cu-body">${c.char?'<span class="cu-tag">キャラ固有</span>':''}<b>${c.t}</b>${evolveBadgeOf(c)}<small>${c.d}</small>${power}<span class="cu-lv"><span class="cu-pips">${upgradePips(lv)}</span><em>${c.evolve?'進化':lv===0?'NEW':`Lv.${lv} → ${lv+1}`}</em></span></span>`;
    b.onclick=()=>pickOption(id);
    box.appendChild(b);
  }
  const heal=document.createElement('button');
  heal.className='card heal';heal.disabled=!own;
  heal.style.setProperty('--ic',UPGRADE_ICON_COLORS.heal);
  heal.innerHTML=`<span class="cu-icon">${upgradeIconSvg('heal')}</span><span class="cu-body"><b>ヒール</b><small>カードは取れません。HPを50%回復します（その場しのぎ）</small></span>`;
  heal.onclick=()=>pickOption(HEAL_PICK);
  box.appendChild(heal);
  $('cardOv').classList.add('show');
  startCardTimer(own);
  autoPickCard();
}
function pickOption(id){
  if(N.role==='guest'){
    if(N.send(N.link,{t:'card',id:N.gameId,phase:run.phase,i:id}))for(const button of $('cards').children)button.disabled=true;
  }else chooseCard(id,0);
}
function chooseCard(id,owner){
  if(!run||!run.paused||!run.cardPending?.includes(owner)||hasPicked(run,owner)||challengeExpired())return;
  if(id!==HEAL_PICK&&(!(run.cardIdsBy?.[owner]??[]).includes(id)||(CARDS[id]?.weapon&&!weaponAvailableFor(run,CARDS[id].weapon,owner))))return;
  run.cardPicks[owner]=id;
  if(run.cardPending.every(slot=>hasPicked(run,slot)))applyPicks();
  else{renderCards();if(run.online)N.snapshot();}
}
function showResult(){
  toggleBattleMenu(false);
  fightUI(false);
  $('campRetreat').hidden=true;$('netExit').hidden=true;
  creditSortie(run);
  const q=run.challenge;
  $('overTitle').textContent=q?(q.expired?'報酬期間が切り替わりました':run.won?'チャレンジ制覇！':'チャレンジ終了'):
    run.stage?.training?(run.won?'演習クリア！':'演習終了'):run.won?'作戦クリア！':run.stage?'作戦失敗…':'味方全滅…';
  $('overChallenge').textContent=q?`クリアしたフェーズ：${q.cleared} / ${CHALLENGE_PHASES.length}\n今回の報酬：${numJP(run.coins)}コイン`+
    (q.awards.length?`（フェーズ${q.awards.join('・')}）`:'')+(q.expired?'\n獲得済みの報酬は保存されています。次回は新しい月の挑戦になります。':''):'';
  $('missionOutro').textContent=run.won?(run.stage?.clear||''):'';
  const loot=run.reward;
  renderCampaignReport(run.stage,run.won?loot:null);
  $('overChapterBonus').textContent=[...(loot?.chapterBonuses||[]).map(b=>`${b.name} 初クリア達成！\nコイン ＋${numJP(b.coins)} ／ 先生経験値 ＋${numJP(b.xp)} ／ 恒常チケット ＋${b.tickets}枚`)].join('\n');
  $('overGrowth').textContent=(run.growthReward||[]).map(a=>`${displayName(charOf(a.id))}：`+
    (a.gain?`経験値 ＋${a.gain}${a.level>a.before?`　Lv.${a.before} → Lv.${a.level}`:''}`:'上限到達')).join('\n')+
    (run.breakReward?`\n${BREAK_MATERIAL_LABELS[run.breakReward.element]} ＋${run.breakReward.amount}`:'')+
    (run.reward?.expBook?'\n経験値の書 ＋1':'')+
    (run.drillBooks?`\n経験値の書 ＋${run.drillBooks}`:'');
  $('overTeacher').textContent=loot&&!loot.training&&!loot.event?`先生経験値 ＋${loot.teacherXP}`+
    (loot.teacherLevel>loot.previousLevel?`　｜　先生 Lv.${loot.previousLevel} → Lv.${loot.teacherLevel}`:''):'';
  $('overTxt').textContent=q?'':`到達フェーズ ${run.phase}｜撃破数 ${run.total}`+
    (loot?.newBlade?`\n${BLADE_STUDENT}（近接）が加入！`:``)+
    (loot?.event&&loot.coins?`\n初クリア報酬：コイン ＋${loot.coins}`:'')+(loot?.event&&loot.tickets?`\n章クリア報酬：限定チケット ＋${loot.tickets}`:'')+
    (loot&&!loot.training&&!loot.event?`\n${loot.first?'初回クリア':'再クリア'}報酬：${loot.coins?`コイン ＋${loot.coins}／`:``}学園ポイント ＋${loot.points}`:'');
  $('retryBtn').textContent=run.stage?.event?(run.online?(N.role==='host'?'部屋に戻る':'退出して期間限定クエストへ'):'期間限定クエストへ'):run.stage?.training?(run.online&&N.role==='host'?'部屋に戻る':'訓練施設へ') :q?(run.online?(N.role==='host'?'部屋に戻る':'退出してチャレンジへ'):'チャレンジに戻る'):run.stage?(run.online?(N.role==='host'?'部屋に戻る':'退出して作戦一覧へ'):'作戦一覧へ'):'メニューへ';
  // 勝利時は「CLEAR」の余韻を見せてからリザルトを出し、お話はリザルトの後に読めるようにする。
  $('overStoryBtn').hidden=!(run.won&&run.stage&&!run.stage.training&&(run.stage.story??STORY_SCENES[run.stage.id])?.outro);
  if(run.won){
    showClearBanner(run.stage?.title??(q?'チャレンジ制覇':'作戦クリア'));
    resultRevealTimer=setTimeout(revealResult,CLEAR_BANNER_MS);
  }else revealResult();
}
const CLEAR_BANNER_MS=2600;
let resultRevealTimer=null;
function showClearBanner(sub){
  const banner=$('clearBanner');
  $('clearBannerSub').textContent=sub;
  banner.hidden=false;banner.classList.remove('play');void banner.offsetWidth;banner.classList.add('play');
}
function revealResult(){
  clearTimeout(resultRevealTimer);resultRevealTimer=null;
  const banner=$('clearBanner');banner.hidden=true;banner.classList.remove('play');
  if(!run)return;
  $('overOv').classList.add('show');
  ($('overStoryBtn').hidden?$('retryBtn'):$('overStoryBtn')).focus?.();
}
function gameOver(){run.over=true;if(run.stage?.tutorial){finishTutorialBattle(false);return;}soundEvent(run,'over');save();showResult();if(run.online)N.snapshot();}

