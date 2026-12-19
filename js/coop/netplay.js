// ---- 最大4人協力 / PeerJS ----
const DD_NET='defense-rogue-v17-';
const NET_WAVE_RULES=7,NET_BULLETS=120,NET_ENEMY_SHOTS=96;
const DD_CODE=/^[0-9]{8}$/;
const NET_LIBS=['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js','https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
function netStorage(k,value){
  try{if(value!==undefined)gameStorage.setItem(k,JSON.stringify(value));else return JSON.parse(gameStorage.getItem(k)||'null');}catch{}
  return null;
}
function netCode(){return String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0');}
function netParty(v){return Array.isArray(v)?[...new Set(v.filter(n=>typeof n==='string'&&charOf(n)))].slice(0,MAX_PARTY):[];}
function netName(v){return typeof v==='string'?v.trim().slice(0,16)||'プレイヤー':'プレイヤー';}
let netLib;
function loadNetLib(){
  if(typeof Peer==='function')return Promise.resolve(Peer);
  if(!netLib)netLib=(async()=>{
    for(const url of NET_LIBS){
      const P=await new Promise(resolve=>{
        const tag=document.createElement('script');let done=false;
        const end=p=>{if(done)return;done=true;clearTimeout(timer);if(!p)tag.remove();resolve(p);};
        const timer=setTimeout(()=>end(null),6000);
        tag.src=url;tag.onload=()=>end(typeof Peer==='function'?Peer:null);tag.onerror=()=>end(null);
        document.head.appendChild(tag);
      });
      if(P)return P;
    }
    throw new Error('通信ライブラリを読み込めません。');
  })().catch(e=>{netLib=null;throw e;});
  return netLib;
}
function openNetPeer(P,id){
  return new Promise((resolve,reject)=>{
    const p=new P(id,{debug:0,secure:true});
    const timer=setTimeout(()=>fail(new Error('接続サーバーが応答しません。')),8000);
    function fail(e){clearTimeout(timer);p.destroy();reject(e);}
    p.once('error',fail);
    p.once('open',()=>{clearTimeout(timer);p.off('error',fail);resolve(p);});
  });
}
const N={
  id:netStorage('dd_friend_code'), friends:new Map(), requests:new Map(), states:new Map(), profiles:new Map(), selectedFriend:null,
  peer:null, room:null, link:null, askLinks:new Set(), opening:null, uiEpoch:0, roomEpoch:0,
  role:null, mode:null, peers:new Map(), roster:[], slot:0, snapAt:0, coins:0, card:null, gameId:null, tick:0,soundSeen:0,
  busy:false,lastSeen:0,lastPing:0,mission:null,missionAward:null,challenge:false,challengeMonth:null,
  init(){
    if(!DD_CODE.test(this.id||'')){this.id=netCode();netStorage('dd_friend_code',this.id);}
    const entries=netStorage('dd_friends');
    if(Array.isArray(entries))for(const e of entries.slice(0,32))if(e&&DD_CODE.test(e.id)&&e.id!==this.id)this.friends.set(e.id,netName(e.name));
    $('myFriend').textContent=this.id;
    // 前に受け取ったフレンドの情報（オフラインでも最後の内容を出す）
    const saved=netStorage('dd_friend_profiles');
    if(Array.isArray(saved))for(const e of saved.slice(0,32))if(e&&DD_CODE.test(e.id)&&e.p)this.profiles.set(e.id,readProfile(e.p));
    // アプリを開いている間はオンライン（フレンドから見えるように、つなぎ口を開けておく）
    this.connect().then(()=>this.refresh()).catch(()=>{});
    $('netName').value=netStorage('dd_net_name')||'';
    this.render();
  },
  name(){return netName($('netName').value);},
  status(t){$('netStatus').textContent=t;$('friendStatus').textContent=t;},
  show(){
    this.uiEpoch++;this.busy=false;
    $('menuOv').classList.remove('show');$('campaignOv').classList.remove('show');$('challengeOv').classList.remove('show');$('facilityOv').classList.remove('show');$('eventOv').classList.remove('show');$('netOv').classList.add('show');
    this.status('オンラインに接続中…');this.render();
    this.connect().then(()=>{if(!this.mode){this.status('部屋を作るか、フレンドの部屋に参加できます。');this.refresh();}})
      .catch(e=>{this.status(e.message||'接続できませんでした。');this.render();});
  },
  async connect(){
    if(this.peer?.open)return this.peer;
    if(this.opening)return this.opening;
    this.opening=(async()=>{
      if(this.peer&&!this.peer.destroyed)this.peer.destroy();
      const P=await loadNetLib();
      let p;
      try{p=await openNetPeer(P,DD_NET+'f-'+this.id);}
      catch(e){if(e.type==='unavailable-id')throw new Error('同じフレンドコードで接続中です。別のタブを閉じてから接続してください。');throw e;}
      this.peer=p;
      p.on('connection',c=>this.acceptWire(c,false));
      p.on('error',e=>{if(e.type!=='peer-unavailable'&&!this.mode)this.status('ネット接続が不安定です。');});
      p.on('disconnected',()=>{if(this.peer===p&&!p.destroyed){try{p.reconnect();}catch{}}});
      return p;
    })().finally(()=>{this.opening=null;this.render();});
    return this.opening;
  },
  async withReady(fn){
    if(this.busy)return;
    this.busy=true;this.render();
    const epoch=this.uiEpoch;
    try{await this.connect();if(epoch===this.uiEpoch)await fn(epoch);}catch(e){if(epoch===this.uiEpoch)this.status(e.message||'接続できませんでした。');}
    finally{if(epoch===this.uiEpoch){this.busy=false;this.render();}}
  },
  send(c,d){if(c?.open)try{c.send(d);return true;}catch{}return false;},
  peerCode(c){const prefix=DD_NET+'f-';return typeof c.peer==='string'&&c.peer.startsWith(prefix)&&DD_CODE.test(c.peer.slice(prefix.length))?c.peer.slice(prefix.length):null;},
  acceptWire(c,viaRoom){
    let first=true;
    const timer=setTimeout(()=>{if(first)c.close();},8500);
    c.on('error',()=>{});
    c.on('close',()=>clearTimeout(timer));
    c.on('data',d=>{
      if(!first||!d||typeof d.t!=='string')return;
      first=false;clearTimeout(timer);
      const id=this.peerCode(c);
      if(!id||id===this.id){c.close();return;}
      if(d.t==='join'){
        const team=netParty(d.party);
        const slot=[1,2,3].find(i=>!this.peers.has(i));
        if(!this.canJoin()||!slot||!team.length||[...this.peers.values()].some(p=>p.id===id)||(!viaRoom&&!this.friends.has(id))){
          this.send(c,{t:'reject'});
          setTimeout(()=>c.close(),400);return;
        }
        if(this.challenge&&(!Number.isSafeInteger(d.teacherLevel)||d.teacherLevel<CHALLENGE_LEVEL)){
          this.send(c,{t:'reject',reason:'teacher-level'});
          setTimeout(()=>c.close(),400);return;
        }
        if(d.waveRules!==NET_WAVE_RULES){
          this.send(c,{t:'reject',reason:'wave-version'});
          setTimeout(()=>c.close(),400);return;
        }
        const p={slot,link:c,id,name:netName(d.name),party:team,gear:readCoopGear(d.gear,team),levels:loadLimitMap(d.levels,team),trained:loadStudentLevels(d.trained,team),promo:validPromotion(d.promo,team),progress:campaignProgress(d.progress),eventProgress:eventProgress(d.eventProgress),drillUnlocked:validDrillUnlock(d.drillUnlocked),breakUnlocked:readBreakUnlock(d.breakUnlocked),stamina:readStamina(d.stamina),lastSeen:Date.now(),lastPing:0,lastInput:0};
        this.peers.set(slot,p);this.watch(c,p);
        this.send(c,{t:'joined',slot,waveRules:NET_WAVE_RULES});
        this.broadcastRoster();
        return;
      }
      if(!viaRoom&&d.t==='ask'){
        this.send(c,{t:'status',name:this.name(),join:this.friends.has(id)&&this.canJoin(),profile:myProfile()});
      }else if(!viaRoom&&d.t==='friend'){
        if(this.friends.has(id)){this.send(c,{t:'friendYes',name:this.name()});}
        else if(this.requests.size<32){
          this.requests.set(id,netName(d.name));this.render();
          this.send(c,{t:'friendWait'});
        }
      }else if(!viaRoom&&d.t==='friendYes'&&this.sentRequests?.has(id)){
        this.addFriend(id,d.name);this.sentRequests.delete(id);
        this.send(c,{t:'friendAck'});
      }
      setTimeout(()=>c.close(),350);
    });
  },
  query(id,d){
    return new Promise(resolve=>{
      if(!this.peer?.open){resolve(null);return;}
      let c,done=false,timer;
      const finish=v=>{if(done)return;done=true;clearTimeout(timer);this.askLinks.delete(c);if(c)c.close();resolve(v);};
      try{c=this.peer.connect(DD_NET+'f-'+id,{serialization:'json',reliable:true});}catch{finish(null);return;}
      this.askLinks.add(c);timer=setTimeout(()=>finish(null),4000);
      c.on('open',()=>{if(!this.send(c,d))finish(null);});
      c.on('data',finish);c.on('error',()=>finish(null));c.on('close',()=>finish(null));
    });
  },
  addFriend(id,name){
    if(this.friends.size>=32&&!this.friends.has(id))return;
    this.friends.set(id,netName(name));netStorage('dd_friends',[...this.friends].map(([id,name])=>({id,name})));
    this.render();
  },
  async refresh(){
    if(this.refreshing||!this.peer?.open)return;
    this.refreshing=true;
    const ids=[...this.friends.keys()];
    try{for(let i=0;i<ids.length;i+=6)await Promise.all(ids.slice(i,i+6).map(async id=>{
      const d=await this.query(id,{t:'ask'});
      if(this.friends.has(id))this.states.set(id,{online:d?.t==='status',join:d?.t==='status'&&d.join===true});
      if(this.friends.has(id)&&d?.t==='status'&&d.profile){this.profiles.set(id,readProfile(d.profile));this.saveProfiles();}
      // フレンドが名前を変えていたら、一覧の名前も新しい名前に直して保存する
      if(this.friends.has(id)&&d?.t==='status'&&typeof d.name==='string'&&netName(d.name)!==this.friends.get(id)){
        this.friends.set(id,netName(d.name));netStorage('dd_friends',[...this.friends].map(([id,name])=>({id,name})));
      }
    }));}finally{this.refreshing=false;this.render();}
  },
  request(){
    const code=$('friendIn').value.trim();
    if(!DD_CODE.test(code)||code===this.id){this.status('相手の8桁のフレンドコードを入力してください。');return;}
    if(this.friends.has(code)){this.status('このフレンドは登録済みです。');return;}
    if(this.friends.size>=32){this.status('フレンドは最大32人です。');return;}
    this.withReady(async epoch=>{
      if(!this.sentRequests)this.sentRequests=new Set();
      this.sentRequests.add(code);
      const d=await this.query(code,{t:'friend',name:this.name()});
      if(epoch!==this.uiEpoch)return;
      if(d?.t==='friendYes'){this.addFriend(code,d.name);this.sentRequests.delete(code);this.status('フレンドに登録しました。');}
      else this.status(d?.t==='friendWait'?'申請を送りました。相手の協力画面で承認してください。':'相手のゲームで「協力プレイ」を開いてから送ってください。');
      if(!d)this.sentRequests.delete(code);
      this.refresh();
    });
  },
  approve(id){
    if(!this.requests.has(id)||this.friends.size>=32&&!this.friends.has(id))return;
    this.withReady(async epoch=>{
      const d=await this.query(id,{t:'friendYes',name:this.name()});
      if(epoch!==this.uiEpoch)return;
      if(d?.t==='friendAck'){
        const name=this.requests.get(id);this.requests.delete(id);this.addFriend(id,name);this.status('フレンドに登録しました。');this.refresh();
      }else this.status('申請した相手がオンラインのときに承認してください。');
    });
  },
  createRoom(){
    if(this.mode)return;
    if(this.challenge&&teacherProgress().level<CHALLENGE_LEVEL){this.status('先生Lv.10で解放されます。');return;}
    this.withReady(async epoch=>{
      const P=await loadNetLib();
      const code=netCode(),room=await openNetPeer(P,DD_NET+'r-'+code);
      if(epoch!==this.uiEpoch||this.mode){room.destroy();return;}
      this.room=room;this.roomCode=code;this.role='host';this.mode='waiting';
      room.on('connection',c=>this.acceptWire(c,true));
      room.on('error',()=>{if(this.room===room)this.status('部屋の接続に問題が発生しました。');});
      this.status('参加を待っています。フレンドは一覧から参加できます。');this.broadcastRoster();
    });
  },
  join(code,friend=false){
    if(!DD_CODE.test(code)||this.mode){this.status('8桁の部屋コードを入力してください。');return;}
    askSortieMember(()=>this.connectRoom(code,friend));
  },
  connectRoom(code,friend=false){
    if(this.mode)return;
    this.withReady(()=>{
      this.mode='joining';this.role='guest';this.status('部屋に接続中…');
      const c=this.peer.connect(DD_NET+(friend?'f-':'r-')+code,{serialization:'json',reliable:true});
      this.link=c;this.watch(c);
      c.on('open',()=>{if(this.link===c){const team=netParty(party);this.send(c,{t:'join',party:team,gear:loadoutGear(team),levels:loadLimitMap(limitLevels,team),trained:loadStudentLevels(studentLevels,team),promo:validPromotion(promotedStarter,team),progress:campaignSave.cleared,eventProgress:eventCleared,drillUnlocked,breakUnlocked,eventCoop:1,waveRules:NET_WAVE_RULES,teacherLevel:teacherProgress().level,stamina:trainingStamina,name:this.name()});}});
      this.joinTimer=setTimeout(()=>{if(this.link===c&&this.mode==='joining')this.drop('部屋に入れません。相手が部屋を開いているか確認してください。');},6500);
      this.render();
    });
  },
  canJoin(){return this.role==='host'&&this.mode==='waiting'&&this.peers.size<COOP_SLOTS-1;},
  activeSlots(){return [0,...[...this.peers.keys()].sort((a,b)=>a-b)];},
  broadcastRoster(){
    this.roster=[{slot:0,name:this.name()},...[...this.peers.values()].sort((a,b)=>a.slot-b.slot).map(({slot,name})=>({slot,name}))];
    for(const p of this.peers.values())this.send(p.link,{t:'roster',members:this.roster,mission:this.mission,challenge:this.challenge});
    this.render();
  },
  watch(c,p=null){
    if(!p){this.lastSeen=Date.now();this.lastPing=0;}
    const active=()=>p?this.peers.get(p.slot)===p:this.link===c;
    c.on('data',d=>{
      if(!active()||!d||typeof d.t!=='string')return;
      (p||this).lastSeen=Date.now();this.receive(c,d,p);
    });
    const lost=()=>{if(active())p?this.loseGuest(p):this.drop('ホストとの接続が切れました。');};
    c.on('close',lost);c.on('error',lost);
  },
  loseGuest(p){
    if(this.peers.get(p.slot)!==p)return;
    this.peers.delete(p.slot);p.link.close();
    if(this.mode==='waiting'){
      this.broadcastRoster();this.status('参加者が退出しました。引き続き参加できます。');
    }else if(this.mode==='game'&&run&&!run.over){
      for(const a of run.allies)if(a.owner===p.slot){a.hp=0;a.dead=true;a.wasDown=true;}
      run.moves[p.slot]=run.aim[p.slot]=null;run.controlled[p.slot]=-1;
      if(run.paused&&run.cardPending?.includes(p.slot))dropCardSlot(p.slot);
      this.snapshot();
    }
  },
  drop(reason,toMenu=false){
    closeStory(false,false);
    this.uiEpoch++;this.roomEpoch++;this.busy=false;
    clearTimeout(this.joinTimer);
    const c=this.link;this.link=null;const r=this.room;this.room=null;
    this.role=this.mode=this.card=this.gameId=this.mission=this.missionAward=this.challengeMonth=null;this.challenge=false;this.origin=null;this.slot=0;this.roster=[];
    const guests=[...this.peers.values()];this.peers.clear();
    for(const p of guests)p.link.close();
    if(c)c.close();if(r)r.destroy();
    networkField=false;
    if(run){save();run=null;}resize();
    $('cardOv').classList.remove('show');$('overOv').classList.remove('show');
    $('netExit').hidden=true;$('campRetreat').hidden=true;hud.style.display='none';fightUI(false);
    $('netOv').classList[toMenu?'remove':'add']('show');
    $('menuOv').classList[toMenu?'add':'remove']('show');
    if(toMenu)renderMenu();
    this.status(reason||'');this.render();
  },
  render(){
    const idle=!this.mode,busy=this.busy||!idle;
    $('hostBtn').disabled=busy;$('joinBtn').disabled=busy;
    $('netStart').hidden=!(this.role==='host'&&this.mode==='waiting'&&this.peers.size>0);
    const stage=coopStage(this.mission),unavailable=stage&&(!stage.training&&coopStageIndex(stage)>this.available(stage)||drillStage(stage.id)&&stage.tier>Math.min(drillUnlocked,...[...this.peers.values()].map(p=>p.drillUnlocked))||breakStage(stage.id)&&stage.tier>commonBreakTier(stage,this));
    $('netStart').disabled=!!unavailable||sortieCost(stage)>staminaStatus().amount;
    $('netStart').textContent=this.challenge?'チャレンジに協力出撃！':(drillStage(this.mission)||breakStage(this.mission))?'演習に協力出撃！':stage?.event?'期間限定クエストに協力出撃！':this.mission?'メインクエストに協力出撃！':'協力で出撃！';
    renderRoomStage(this);
    $('roomDisplay').textContent=this.room&&this.mode!=='game'?'部屋コード：'+this.roomCode:'';
    $('netMembers').textContent=(this.mode==='lobby'||this.mode==='waiting')?
      (this.roster.length||1)+'/'+COOP_SLOTS+'人 ｜ '+(this.roster.length?this.roster.map(p=>p.name+(p.slot===this.slot?'（自分）':'')).join(' / '):this.name()):'';
    const box=$('friendList');box.replaceChildren();
    const row=(label,buttons)=>{
      const e=document.createElement('div');e.className='friendRow';
      const t=document.createElement('span');t.textContent=label;e.appendChild(t);
      for(const [s,f,disabled] of buttons){const b=document.createElement('button');b.className='chip';b.textContent=s;b.onclick=f;b.disabled=!!disabled;e.appendChild(b);}
      box.appendChild(e);
    };
    for(const [id,name] of this.requests)row(name+'（'+id+'）から申請',[['承認',()=>this.approve(id),this.busy],['拒否',()=>{this.requests.delete(id);this.render();}]]);
    for(const [id,storedName] of this.friends){
      const state=this.states.get(id);
      // 詳細と同じく、受け取ったプロフィールの名前を優先する
      const name=this.profiles.get(id)?.name||storedName;
      row(name+' · '+(state?.join?'部屋あり':state?.online?'オンライン':state?'通信未確認':'未確認'),[
        ['詳細',()=>{this.selectedFriend=id;this.render();}],
        ['参加',()=>this.join(id,true),busy||!state?.join],
        ['削除',()=>{this.friends.delete(id);this.states.delete(id);this.profiles.delete(id);this.saveProfiles();if(this.selectedFriend===id)this.selectedFriend=null;netStorage('dd_friends',[...this.friends].map(([id,name])=>({id,name})));this.render();}]
      ]);
    }
    this.renderFriendDetail();
  },
  saveProfiles(){netStorage('dd_friend_profiles',[...this.profiles].map(([id,p])=>({id,p})));},
  renderFriendDetail(){
    const box=$('friendDetail'),id=this.selectedFriend;
    if(!id||!this.friends.has(id)){box.hidden=true;box.replaceChildren();return;}
    const p=this.profiles.get(id),st=this.states.get(id);
    const icon=p?.icon?.kind==='char'?`<img alt="" src="assets/images/party-mini/${p.icon.skin}.webp">`:TEACHER_SILHOUETTE[p?.icon?.gender==='m'?'m':'f'];
    box.hidden=false;
    const head=document.createElement('div');head.className='friend-head';
    head.innerHTML=`<span class="friend-icon frame-${p?.frame??0}">${icon}</span>`;
    const nm=document.createElement('strong');nm.textContent=p?.name??this.friends.get(id);head.appendChild(nm);
    const lines=[
      p?.intro?p.intro:'（自己紹介はまだありません）',
      p?.fav?`お気に入り：${p.fav.name}（凸 ${p.fav.breaks}）`:(p?'お気に入り：なし':'お気に入り：まだ受け取っていません'),
      p?`アチーブメント：${p.ach}件`:'アチーブメント：まだ受け取っていません',
      `状態：${st?.join?'部屋あり（参加できます）':st?.online?'オンライン':st?'オフライン':'未確認'}`,
      p&&!st?.online?'※オフラインのため、最後に受け取った内容です。相手がオンラインのときに更新されます。':''
    ];
    box.replaceChildren(head,...lines.map(t=>{const e=document.createElement('p');e.textContent=t;return e;}));
    if(st?.join){const b=document.createElement('button');b.className='btn';b.textContent='部屋に参加';b.onclick=()=>this.join(id,true);box.appendChild(b);}
  }
};
// 診断用の一行をゲスト画面の下に出す（原因調査のあと消す）
function diagLine(t){
  let line=document.getElementById('dbgLine');
  if(!line){line=document.createElement('div');line.id='dbgLine';
    line.style.cssText='position:fixed;left:0;bottom:0;z-index:99998;background:rgba(0,0,0,.7);color:#9f9;font:10px/1.3 monospace;padding:2px 4px;pointer-events:none';
    document.body.appendChild(line);}
  line.textContent=t;
}
// 相手から届いたプロフィールを、表示できる形に整える（届いた値は信用しない）
function readProfile(p){
  const skinOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(v);
  const icon=p?.icon?.kind==='char'&&skinOk(p.icon.skin)?{kind:'char',skin:p.icon.skin}:{kind:'sil',gender:p?.icon?.gender==='m'?'m':'f'};
  const fav=p?.fav&&skinOk(p.fav.skin)?{name:netName(p.fav.name),skin:p.fav.skin,breaks:Number.isInteger(p.fav.breaks)?Math.max(0,Math.min(LIMIT_MAX,p.fav.breaks)):0}:null;
  return {name:netName(p?.name),icon,frame:Number.isInteger(p?.frame)&&p.frame>=0&&p.frame<=2?p.frame:0,intro:sanitizeIntro(p?.intro),fav,ach:Number.isInteger(p?.ach)?Math.max(0,Math.min(9999,p.ach)):0};
}
Object.assign(N,{
  campaignAvailable(){return Math.min(campaignSave.cleared,...[...this.peers.values()].map(p=>p.progress));},
  available(stage){
    return stage.event?Math.min(eventCleared,...[...this.peers.values()].map(p=>p.eventProgress??0)):this.campaignAvailable();
  },
  waitBetweenMissions(){
    if(storyUI&&this.role==='guest'&&storyUI.part==='outro')storyUI.returnTo=$('netStoryIntro');
    else closeStory(false,false);
    this.gameId=this.card=this.missionAward=this.challengeMonth=null;this.tick=0;
    run=null;networkField=false;resize();
    $('cardOv').classList.remove('show');$('overOv').classList.remove('show');$('netExit').hidden=true;
    hud.style.display='none';fightUI(false);$('netOv').classList.add('show');
  },
  resumeCampaignRoom(){
    if(this.role!=='host'||this.mode!=='game'||!run||(!run.stage&&!run.challenge)||!run.over)return;
    const stage=run.stage,stages=stage?.event?EVENT_STAGES:CAMPAIGN;
    const next=stage&&!stage.training&&run.won?stages[coopStageIndex(stage)+1]:null;
    if(next&&coopStageIndex(next)<=this.available(next))this.mission=next.id;
    if(stage?.event)eventSelected=eventStage(this.mission).index;
    for(const p of this.peers.values())this.send(p.link,{t:'lobbyBack',id:this.gameId});
    this.mode='waiting';this.waitBetweenMissions();
    this.status(this.challenge?'同じ部屋でチャレンジに再挑戦できます。':(drillStage(this.mission)||breakStage(this.mission))?'同じ部屋で演習に再挑戦できます。':'同じ部屋で次の作戦に進めます。');this.broadcastRoster();
  },
  launch(){
    if(this.role!=='host'||this.mode!=='waiting'||!this.peers.size)return;
    const local=netParty(party);
    if(!local.length){this.status('出撃キャラを1体以上選んでください。');return;}
    for(const p of [...this.peers.values()])if(!p.link.open)this.loseGuest(p);
    if(!this.peers.size)return;
    const stage=coopStage(this.mission);
    if(this.challenge&&teacherProgress().level<CHALLENGE_LEVEL){this.status('先生Lv.10で解放されます。');return;}
    if(stage&&!stage.training&&coopStageIndex(stage)>this.available(stage)){this.status('全員が解放済みの作戦を選んでください。');return;}
    if(drillStage(stage?.id)&&stage.tier>Math.min(drillUnlocked,...[...this.peers.values()].map(p=>p.drillUnlocked))){this.status('参加者全員が解放済みの難易度を選んでください。');return;}
    if(breakStage(stage?.id)&&stage.tier>commonBreakTier(stage,this)){this.status('参加者全員が解放済みの難易度を選んでください。');return;}
    const cost=sortieCost(stage);
    if(cost&&[...this.peers.values()].some(p=>staminaStatus(Date.now(),p.stamina).amount<cost)){
      this.status(`参加者全員にスタミナ ${cost} が必要です。`);return;
    }
    if(!spendSortieStamina(stage)){this.status(`スタミナが ${cost} 必要です。`);return;}
    if(cost)for(const p of this.peers.values()){
      const current=staminaStatus(Date.now(),p.stamina);
      p.stamina=staminaAfterSpend(current,cost);
    }
    this.mode='game';this.gameId=netCode();this.tick=0;this.snapAt=0;this.missionAward=null;
    networkField=true;reseed(this.gameId);resize();
    const groups=[{slot:0,team:local,levels:limitLevels,trained:studentLevels,promo:promotedStarter},...[...this.peers.values()].sort((a,b)=>a.slot-b.slot).map(p=>({slot:p.slot,team:p.party,levels:p.levels,trained:p.trained,promo:p.promo,gear:p.gear}))];
    this.challengeMonth=this.challenge?rewardMonth():null;
    run=this.challenge?makeChallengeRun(groups,true,this.challengeMonth):makeRun(groups,true,stage);
    this.begin();
    for(const p of this.peers.values())this.send(p.link,{t:'start',id:this.gameId,mission:stage?.id??null,challengeMonth:this.challengeMonth});
    this.snapshot();
  },
  begin(){
    closeStory(false,false);
    $('netOv').classList.remove('show');$('menuOv').classList.remove('show');$('campaignOv').classList.remove('show');$('friendOv').classList.remove('show');
    $('netExit').hidden=false;hud.style.display='block';fightUI(true);
    hud.textContent='協力プレイを開始…';
  },
  receive(c,d,p){
    if(d.t==='ping'){this.send(c,{t:'pong',stamina:trainingStamina,drillUnlocked,breakUnlocked});return;}
    if(d.t==='pong'&&p&&this.mode==='waiting'){p.stamina=readStamina(d.stamina);p.drillUnlocked=validDrillUnlock(d.drillUnlocked);p.breakUnlocked=readBreakUnlock(d.breakUnlocked);this.render();return;}
    if(d.t==='lobbyTraining'&&p&&this.mode==='waiting'){
      p.trained=loadStudentLevels(d.trained,p.party);p.stamina=readStamina(d.stamina);p.drillUnlocked=validDrillUnlock(d.drillUnlocked);p.breakUnlocked=readBreakUnlock(d.breakUnlocked);this.render();return;
    }
    if(d.t==='leave'){p?this.loseGuest(p):this.drop('ホストが協力プレイを終了しました。');return;}
    if(this.role==='guest'){
      if(this.mode==='joining'&&d.t==='joined'&&Number.isInteger(d.slot)&&d.slot>0&&d.slot<COOP_SLOTS){
        if(d.waveRules!==NET_WAVE_RULES){this.send(c,{t:'leave'});this.drop('ホストとバージョンが違います。全員が最新版を開いてください。');return;}
        clearTimeout(this.joinTimer);this.mode='lobby';this.slot=d.slot;
        this.status('ホストの出撃を待っています。');this.render();
      }else if(this.mode==='joining'&&d.t==='reject'){
        this.drop(d.reason==='wave-version'?'ホストとバージョンが違います。全員が最新版を開いてください。':d.reason==='event-version'?'期間限定クエストの協力には最新版が必要です。ゲームを開き直してください。':d.reason==='teacher-level'?'チャレンジ協力は参加者全員が先生Lv.10以上で遊べます。':'部屋に参加できません。満員か、出撃済みの可能性があります。');
      }else if(this.mode==='lobby'&&d.t==='roster'&&Array.isArray(d.members)&&d.members.length<=COOP_SLOTS){
        this.roster=d.members.filter(m=>m&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<COOP_SLOTS)
          .map(m=>({slot:m.slot,name:netName(m.name)}));
        this.challenge=d.challenge===true;this.mission=this.challenge?null:coopStage(d.mission)?.id??null;this.render();
      }else if(this.mode==='lobby'&&d.t==='start'&&typeof d.id==='string'&&DD_CODE.test(d.id)){
        const qMonth=d.challengeMonth??null;
        if((qMonth!==null)!==this.challenge || (qMonth!==null&&(teacherProgress().level<CHALLENGE_LEVEL||qMonth!==rewardMonth()||d.mission!=null))){
          this.send(this.link,{t:'leave'});this.drop('チャレンジには先生Lv.10と、ホストと同じ報酬期間が必要です。');return;
        }
        this.challengeMonth=qMonth;
        const stage=d.mission==null?null:coopStage(d.mission);
        if(d.mission!=null&&(!stage||!stage.training&&coopStageIndex(stage)>(stage.event?eventCleared:campaignSave.cleared)||drillStage(stage.id)&&stage.tier>drillUnlocked||breakStage(stage.id)&&stage.tier>breakUnlocked[stage.element])){
          this.send(this.link,{t:'leave'});this.drop('この作戦は未解放です。先の作戦から順に進めてください。');return;
        }
        if(!spendSortieStamina(stage)){
          this.send(this.link,{t:'leave'});this.drop(`出撃にはスタミナ ${sortieCost(stage)} が必要です。`);return;
        }
        this.mission=stage?.id??null;this.missionAward=null;networkField=true;
        this.mode='game';this.gameId=d.id;this.tick=-1;this.soundSeen=0;this.coins=0;this.card=null;resize();this.begin();
      }else if(this.mode==='game'&&d.t==='lobbyBack'&&d.id===this.gameId&&(run?.stage||run?.challenge)&&run.over){
        this.mode='lobby';this.waitBetweenMissions();
        this.send(c,{t:'lobbyTraining',trained:studentLevels,stamina:trainingStamina,drillUnlocked,breakUnlocked});this.status(this.challenge?'ホストの再出撃を待っています。':'ホストが次の作戦を選んでいます。');this.render();
      }else if(this.mode==='game'&&d.t==='snap'&&d.id===this.gameId){
        const before=this.tick;
        this.applySnapshot(d);
        // 戦場データが検証で弾かれた場合は、無言で止まらないように画面に出す（原因調査用）。
        if(this.tick===before&&Number.isSafeInteger(d.seq)&&d.seq>before)hud.textContent='戦場データを受け取れませんでした。ホストと版を揃えて入り直してください。';
        // 診断用の一行（原因調査のあと消す）：味方・自分の位置・カメラ・画面サイズ
        if(run){
          const mine=manualUnit(run,this.slot);
          diagLine(`診断 味方${run.allies.length} 敵${run.enemies.length} 自分${mine?`(${Math.round(mine.x)},${Math.round(mine.y)})`:'なし'} カメラ(${Math.round(camera.x)},${Math.round(camera.y)}) 画面${W}x${H} 停止${run.paused?1:0} 表示中:${[...document.querySelectorAll('.ov.show')].map(e=>e.id).join(',')}`);
        }
      }
      return;
    }
    if(!p||this.role!=='host'||this.mode!=='game'||d.id!==this.gameId||!run||run.over)return;
    if(d.t==='control'&&!run.paused&&['move','moveStop','aim','stop','select','skill','autoMove','autoSkill'].includes(d.kind)){
      const stamp=Date.now(),key='time_'+d.kind;
      if(d.kind==='moveStop'||stamp-(p[key]||0)>=(d.kind==='move'||d.kind==='aim'?32:12)){
        p[key]=stamp;applyControl(p.slot,d);
      }
    }
    if(d.t==='card'&&run.paused&&run.cardPending?.includes(p.slot)&&d.phase===run.phase&&Number.isInteger(d.i))chooseCard(d.i,p.slot);
  },
  snapshot(){
    if(this.role!=='host'||!run||!this.peers.size)return;
    const row=(items,limit,map)=>items.slice(0,limit).map(map);
    const n=v=>Math.round(v*10)/10;
    const f=v=>v?[n(v.x),n(v.y),n(v.t)]:null;
    const R=run;
    const data={
      t:'snap',id:this.gameId,seq:++this.tick,phase:R.phase,need:R.need,phaseT:R.phaseT,kills:R.kills,total:R.total,coins:R.coins,
      waveRules:NET_WAVE_RULES,missionT:R.missionT??0,rescueMask:R.rescueMask??0,
      campaignReport:R.reward?.rating?[R.reward.rating.seconds,R.reward.rating.down,R.reward.rating.breaches,R.reward.rating.rescued??0]:undefined,
      over:R.over,won:R.won===true,paused:R.paused,chest:R.chestReport??null,cardPending:R.cardPending,cardPicks:R.cardPicks,weapons:R.weaponLevels,cardIdsBy:R.cardIdsBy,stBy:R.stBy,charLv:R.charLv,upgrades:R.upgradeLevels,cards:R.cardLevelsBy,level:R.level,xp:R.xp,
      allies:row(R.allies,COOP_SLOTS*MAX_PARTY,a=>[a.c.name,a.owner,n(a.x),n(a.hp),n(a.maxHp),a.dead,a.skin,n(a.y),a.idx,Math.min(SKILL_COOLDOWN,Math.ceil(a.skillCd*10)/10),a.promoted===true]),
      enemies:row(R.enemies,96,e=>[e.type,n(e.x),n(e.y),n(e.hp),n(e.max),e.r,e.engaged,e.element??null,e.mon??0]),
      bossIndex:R.enemies.findIndex(e=>e.boss),
      eventBoss:R.stage?.event?R.enemies.filter(e=>e.boss).map(e=>[e.markedX??null,e.attackCount??0])[0]:undefined,
      bullets:row(R.bullets,NET_BULLETS,b=>[n(b.x),n(b.y)]),
      bulletElements:row(R.bullets,NET_BULLETS,b=>b.element??null),
      bulletAngles:row(R.bullets,NET_BULLETS,b=>Number.isFinite(b.vx)&&Number.isFinite(b.vy)?Math.round(Math.atan2(b.vy,b.vx)*100)/100:null),
      slashes:row(R.slashes||[],24,s=>[n(s.x),n(s.y),s.angle,s.radius,s.arc,s.t,s.element??null]),
      pops:row(R.pops.slice(-20),20,p=>[n(p.x),n(p.y),p.t,p.c,n(p.life)]),
      blastImpacts:R.blastImpacts?.length?row(R.blastImpacts,BLAST_FX_LIMIT,e=>[n(e.x),n(e.y),e.tier,e.element,e.life,n(e.radius??58),n(e.zone??0)]):undefined,
      focus:R.aim.map(f),control:R.controlled,autoMove:R.autoMove,autoSkill:R.autoSkill,
      cover:row(R.cover,7,w=>[n(w.x),n(w.y),w.w,w.h,n(w.hp),w.max,w.temp===true]),
      enemyShots:row(R.enemyShots,NET_ENEMY_SHOTS,b=>[n(b.x),n(b.y),b.element??null]),
      zones:row(R.zones||[],ZONE_MAX,z=>[n(z.x),n(z.y),z.r,n(z.life),z.element??null]),
      golems:row(R.golems||[],GOLEM_MAX_PER_OWNER*COOP_SLOTS,g=>[n(g.x),n(g.y),n(g.life),g.element??null,n(g.hp),n(g.maxHp)]),
      gun:row(R.allies,COOP_SLOTS*MAX_PARTY,a=>[a.idx,Math.round(a.gunAngle*100)/100,a.flash>0]),
      vertical:row(R.allies,COOP_SLOTS*MAX_PARTY,a=>[a.idx,a.vertical||0]),
      levels:R.allies.filter(a=>a.level>0).map(a=>[a.idx,a.level]),
      trained:R.allies.filter(a=>a.studentLevel>1).map(a=>[a.idx,a.studentLevel]),
      challenge:R.challenge?{cleared:R.challenge.cleared,expired:R.challenge.expired}:null,
      sounds:R.soundEvents

    };
    for(const p of this.peers.values())this.send(p.link,data);
  },
  applySnapshot(s){
    const num=Number.isFinite;
    const stage=coopStage(this.mission),configuredBoss=stageBoss(stage);
    const arr=(a,n,fn)=>Array.isArray(a)&&a.length<=n&&a.every(fn);
    const row=(r,n)=>Array.isArray(r)&&r.length===n;
    if(!num(s.missionT)||s.missionT<0||s.missionT>86400||!Number.isSafeInteger(s.rescueMask)||s.rescueMask<0||s.rescueMask>=(1<<(missionObjective(stage)?.rescueOffsets?.length??0))||
      !Number.isSafeInteger(s.seq)||s.seq<=this.tick||
      ![s.phase,s.need,s.kills,s.total,s.coins].every(num)||
      !arr(s.allies,COOP_SLOTS*MAX_PARTY,r=>row(r,11)&&r.slice(7,9).every(num)&&typeof r[10]==='boolean'&&(!r[10]||!!validPromotion(r[0]))&&r[9]>=0&&r[9]<=SKILL_COOLDOWN&&typeof r[0]==='string'&&charOf(r[0])&&r.slice(1,5).every(num)&&r[4]>0&&validSkin(r[6]))||
      !arr(s.enemies,96,r=>row(r,9)&&(r[7]===null||validElement(r[7]))&&Number.isInteger(r[8])&&r[8]>=0&&r[8]<=MONSTERS.length&&['tank','normal','fast'].includes(r[0])&&r.slice(1,6).every(num)&&r[4]>0&&r[5]>0&&(r[5]<=30||configuredBoss&&r[0]==='tank'&&r[5]===configuredBoss.radius))||
      !arr(s.bullets,NET_BULLETS,r=>row(r,2)&&r.every(num))||
      !arr(s.pops,20,r=>row(r,5)&&num(r[0])&&num(r[1])&&typeof r[2]==='string'&&r[2].length<=24&&typeof r[3]==='string'&&/^#[0-9a-f]{3,6}$/i.test(r[3])&&num(r[4]))||
      !arr(s.focus,COOP_SLOTS,r=>r===null||row(r,3)&&r.every(num))||
      !row(s.control,COOP_SLOTS)||!s.control.every(Number.isInteger)||
      ![s.autoMove,s.autoSkill].every(a=>row(a,COOP_SLOTS)&&a.every(v=>typeof v==='boolean'))||
      !arr(s.cover,7,r=>row(r,7)&&r.slice(0,6).every(num)&&r[5]>0)||
      !arr(s.enemyShots,NET_ENEMY_SHOTS,r=>row(r,3)&&num(r[0])&&num(r[1])&&(r[2]===null||validElement(r[2]))))return;
    const q=s.challenge??null;
    if((q!==null)!==this.challenge)return;
    if(q!==null&&(!Number.isSafeInteger(s.phase)||s.phase<1||s.phase>CHALLENGE_PHASES.length||
      s.need!==CHALLENGE_PHASES[s.phase-1]||!Number.isSafeInteger(q.cleared)||q.cleared<0||
      q.cleared>s.phase||q.cleared<Math.max(0,s.phase-1)||q.cleared<(run?.challenge?.cleared??0)||
      (q.cleared===s.phase&&s.kills<s.need)||typeof q.expired!=='boolean'||(q.expired&&s.over!==true)))return;
    // v10の旧ビルドとも同じ部屋に入れるよう、属性は任意の追加項目で同期する。
    const bulletElements=row(s.bulletElements,s.bullets.length)&&s.bulletElements.every(e=>e===null||validElement(e))?s.bulletElements:[];
    const bulletAngles=row(s.bulletAngles,s.bullets.length)&&s.bulletAngles.every(a=>a===null||num(a)&&Math.abs(a)<=3.15)?s.bulletAngles:[];
    const waves=wavesFor(stage,q!==null);
    if(s.waveRules!==NET_WAVE_RULES||!Number.isInteger(s.phase)||s.phase<1||s.phase>waves.length||s.need!==waves[s.phase-1])return;
    const priorQ=run?.challenge,priorCoins=run?.coins??0;
    const wasOver=run?.over;this.tick=s.seq;
    if(s.paused&&JSON.stringify(run?.cardPending)!==JSON.stringify(s.cardPending))this.card=null;
    // 旧ホストが送る撃破コインは受け取らない。チャレンジ報酬は各自のセーブに対して付与する。
    // 旧ゲストには通常の tank として表示される。新ゲストは別スプライトと予兆を描画する。
    const bossIndex=configuredBoss&&Number.isInteger(s.bossIndex)&&s.bossIndex>=0&&s.bossIndex<s.enemies.length&&
      s.enemies[s.bossIndex][0]==='tank'&&s.enemies[s.bossIndex][7]===(configuredBoss.element??null)?s.bossIndex:-1;
    const eventBoss=s.eventBoss;
    const bossCue=stage?.event&&bossIndex>=0&&row(eventBoss,2)&&(eventBoss[0]===null||num(eventBoss[0])&&eventBoss[0]>=0&&eventBoss[0]<=W)&&Number.isSafeInteger(eventBoss[1])&&eventBoss[1]>=0?
      {markedX:eventBoss[0],attackCount:eventBoss[1]}:{};
    const won=s.over===true&&s.won===true&&(q?q.cleared===CHALLENGE_PHASES.length&&!q.expired:
      (missionObjective(stage)?s.missionT<=missionObjective(stage).limit:s.phase===waves.length));
    const report=won&&row(s.campaignReport,4)?(stage?.training?drillRating(...s.campaignReport.slice(0,3)):campaignRating(stage,...s.campaignReport)):null;
    const prevUnits=run?.online?{allies:run.allies||[],enemies:run.enemies||[]}:null;
    run={online:true,stage,won,missionT:s.missionT,rescueMask:s.rescueMask,reward:this.missionAward,growthReward:run?.growthReward,drillBooks:run?.drillBooks,breakReward:run?.breakReward,phase:s.phase,need:s.need,phaseT:Math.max(0,Math.min(phaseSecondsOf(stage),Number(s.phaseT)||0)),kills:s.kills,total:s.total,coins:q?priorCoins:0,over:s.over===true,paused:s.paused===true,
      weaponLevels:sanitizeWeapons(s.weapons),chestReport:sanitizeChest(s.chest),cardPending:Array.isArray(s.cardPending)&&s.cardPending.every(i=>Number.isInteger(i)&&i>=0&&i<COOP_SLOTS)?s.cardPending:[],cardPicks:sanitizePicks(s.cardPicks),level:Number.isInteger(s.level)?s.level:1,xp:Number.isInteger(s.xp)?s.xp:0,cardIdsBy:sanitizeCardIdsBy(s.cardIdsBy),
      upgradeLevels:sanitizeUpgrades(s.upgrades),
      cardLevelsBy:sanitizeCardLevelsBy(s.cards),
      stBy:sanitizeStBy(s.stBy),
      charLv:sanitizeCharLv(s.charLv),
      allies:s.allies.map(([name,owner,x,hp,maxHp,dead,skin,y,idx,skillCd,promoted])=>({c:charOf(name),skin,owner,x,y,idx,skillCd,promoted,rar:unitRarity(charOf(name),promoted),hp,maxHp,dead})),
      enemies:s.enemies.map(([type,x,y,hp,max,r,engaged,element,mon],i)=>({type,x,y,hp,max,r,engaged,element,mon,boss:i===bossIndex,...(i===bossIndex?bossCue:{})})),
      bullets:s.bullets.map(([x,y],i)=>({x,y,element:bulletElements[i],angle:bulletAngles[i]})),
      slashes:arr(s.slashes,24,r=>row(r,7)&&r.slice(0,6).every(num)&&r[3]>=4&&r[3]<=1000&&r[4]>0&&r[4]<=Math.PI&&r[5]>0&&r[5]<=.22&&(r[6]===null||validElement(r[6])))?s.slashes.map(([x,y,angle,radius,arc,t,element])=>({x,y,angle,radius,arc,t,element})):[],pops:s.pops.filter(p=>!/^\+\d+🪙$/.test(p[2])).map(([x,y,t,c,life])=>({x,y,t,c,life})),
      blastImpacts:arr(s.blastImpacts,BLAST_FX_LIMIT,e=>row(e,7)&&num(e[0])&&num(e[1])&&e[0]>=-80&&e[0]<=W+80&&e[1]>=-80&&e[1]<=H+80&&num(e[5])&&e[5]>0&&e[5]<=200&&num(e[6])&&e[6]>=0&&e[6]<=BLAST_RANGE_TIME&&
        Number.isInteger(e[2])&&e[2]>=1&&e[2]<=3&&(e[3]===null||validElement(e[3]))&&num(e[4])&&e[4]<=BLAST_FX_TIME)?
        s.blastImpacts.map(([x,y,tier,element,life,radius,zone])=>({x,y,tier,element,life,radius,zone})):[],
      aim:s.focus.map(r=>r?{x:r[0],y:r[1],t:r[2]}:null),controlled:s.control,autoMove:s.autoMove,autoSkill:s.autoSkill,
      cover:s.cover.map(([x,y,w,h,hp,max,temp])=>({x,y,w,h,hp,max,temp})),
      enemyShots:s.enemyShots.map(([x,y,element])=>({x,y,element})),
      // 範囲魔法の陣・召喚魔法のゴーレム（古い版から来た場合は無いので空にする）
      zones:arr(s.zones,ZONE_MAX,r=>row(r,4)&&num(r[0])&&num(r[1])&&num(r[2])&&r[2]>0&&r[2]<=200&&num(r[3])&&r[3]>0&&r[3]<=ZONE_LIFE&&(r[4]===null||validElement(r[4])))?
        s.zones.map(([x,y,r,life,element])=>({x,y,r,life,element,tick:0,dmg:0})):[],
      golems:arr(s.golems,GOLEM_MAX_PER_OWNER*COOP_SLOTS,r=>row(r,6)&&num(r[0])&&num(r[1])&&num(r[2])&&r[2]>0&&num(r[4])&&num(r[5])&&r[5]>0&&(r[3]===null||validElement(r[3])))?
        s.golems.map(([x,y,life,element,hp,maxHp])=>({x,y,life,element,hp,maxHp,golem:true,tick:0,dmg:0,owner:-1})):[]};
    if(won&&stage&&!this.missionAward)run.reward=this.missionAward=creditStageWin(stage,report);
    if(q){
      run.challenge=priorQ??newChallenge(this.challengeMonth);
      run.challenge.cleared=q.cleared;run.challenge.expired=q.expired;
      claimChallenge(run);
    }
    if(arr(s.vertical,COOP_SLOTS*MAX_PARTY,r=>row(r,2)&&Number.isInteger(r[0])&&[-1,0,1].includes(r[1]))){
      const vertical=new Map(s.vertical);
      for(const a of run.allies)a.vertical=vertical.get(a.idx)||0;
    }
    if(arr(s.gun,COOP_SLOTS*MAX_PARTY,r=>row(r,3)&&Number.isInteger(r[0])&&num(r[1])&&Math.abs(r[1])<=3.15&&typeof r[2]==='boolean')){
      for(const a of run.allies){
        const g=s.gun.find(p=>p[0]===a.idx);
        if(g){a.gunAngle=g[1];a.flash=g[2]?.11:0;}
      }
    }
    if(arr(s.levels,COOP_SLOTS*MAX_PARTY,r=>row(r,2)&&Number.isInteger(r[0])&&r[1]===validLimit(r[1]))){
      const levels=new Map(s.levels);for(const a of run.allies){a.level=levels.get(a.idx)||0;a.rar=unitRarity(a.c,a.promoted,a.level);}
    }
    if(arr(s.trained,COOP_SLOTS*MAX_PARTY,r=>row(r,2)&&Number.isInteger(r[0])&&r[1]===studentLevelOf(r[1]))){
      const trained=new Map(s.trained);for(const a of run.allies)a.studentLevel=trained.get(a.idx)||1;
    }
    smoothUnits(prevUnits,run);
    takeSounds(s.sounds);
    if(run.chestReport){if(!$('chestOv').classList.contains('show'))showChestReport(run);}
    else $('chestOv').classList.remove('show');
    if(run.over){if(!wasOver)showResult();$('cardOv').classList.remove('show');}
    else if(run.paused&&!run.chestReport){
      if(this.card!==run.phase){this.card=run.phase;renderCards();}
    }else{$('cardOv').classList.remove('show');this.card=null;}
    updateHUD();
  },
  pulse(now){
    const time=Date.now();
    const ping=(p,c,gone)=>{
      if(!c?.open)return;
      if(time-p.lastSeen>22000){gone();return;}
      if(time-p.lastPing>=3000){p.lastPing=time;this.send(c,{t:'ping'});}
    };
    if(this.role==='guest')ping(this,this.link,()=>this.drop('ホストからの応答が途切れました。'));
    if(this.role==='host'){
      for(const p of this.peers.values())ping(p,p.link,()=>this.loseGuest(p));
      if(this.mode==='game'&&now>=this.snapAt){this.snapAt=now+100;this.snapshot();}
    }
  },
  leave(toMenu){
    if(this.role==='host')for(const p of this.peers.values())this.send(p.link,{t:'leave'});
    else this.send(this.link,{t:'leave'});
    this.drop('',toMenu);
  }
});


