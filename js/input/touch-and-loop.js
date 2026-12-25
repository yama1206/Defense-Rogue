// ---- スマホ操作：移動と照準は別々の指で同時に操作可能 ----
let dragControl=null,lastControlSend=0;
const STICK_DEAD=6,STICK_RADIUS=38;
function stickVector(dx,dy){
  const len=Math.hypot(dx,dy);
  if(len<=STICK_DEAD)return {dx:0,dy:0};
  const scale=Math.min(1,(len-STICK_DEAD)/(STICK_RADIUS-STICK_DEAD))/len;
  return {dx:dx*scale,dy:dy*scale};
}
// 操作方法：'stick'＝下部のスティック（従来）、'drag'＝キャラを直接ドラッグして動かす
const DRAG_GRAB_R=48;
// 直接ドラッグ中は、指（マウス）の位置へ向かうベクトルを毎回計算し直す
function refreshFollow(){
  if(!dragControl?.follow)return;
  const a=manualUnit(run,mySlot());
  if(!a)return;
  const v=stickVector(dragControl.px-a.x,dragControl.py-a.y);
  if((dragControl.dx||dragControl.dy)&&!v.dx&&!v.dy)sendControl('moveStop');
  Object.assign(dragControl,v);
}
function paintMoveStick(){
  const el=$('moveStick');el.hidden=!dragControl||!!dragControl.follow;
  if(!dragControl)return;
  el.style.left=dragControl.x+'px';el.style.top=dragControl.y+'px';
  el.style.setProperty('--stick-x',dragControl.dx*25+'px');el.style.setProperty('--stick-y',dragControl.dy*25+'px');
}
function clearMoveStick(send=false){
  if(send&&dragControl)sendControl('moveStop');
  dragControl=null;paintMoveStick();
}
function clearBattleTouch(send=false){
  clearMoveStick(send);
}
function mySlot(){return N.role==='guest'?N.slot:0;}
function sendControl(kind,extra={}){
  if(!run||run.over||run.paused)return;
  if(run.autoMove[mySlot()]&&['move','moveStop','aim','stop'].includes(kind))return;
  if(N.role==='guest')N.send(N.link,{t:'control',id:N.gameId,kind,...extra});
  else applyControl(0,{kind,...extra});
}
function fightUI(on){
  $('battleControls').hidden=!on;$('audioBtn').hidden=true;$('battleAuto').hidden=!on;
  if(on)renderBattleAuto();
  if(!on){clearBattleTouch();openSoundPanel(false);$('upgradeStrip').replaceChildren();}
  if(!on)$('xpBar').hidden=true;
}
function worldPoint(e){return{x:(e.clientX-viewX)/viewScale+camera.x,y:(e.clientY-viewY)/viewScale+camera.y};}
function renderBattleAuto(){
  const slot=mySlot(),moving=!!run?.autoMove[slot],skills=!!run?.autoSkill[slot];
  for(const [id,flag] of [['auto',moving],['skillAuto',skills]]){
    const button=$(id+'Btn'),label=$(id+'State'),next=flag?'ON':'OFF';
    if(label.textContent!==next){button.setAttribute('aria-pressed',String(flag));label.textContent=next;}
    const disabled=!run||run.paused||run.over;if(button.disabled!==disabled)button.disabled=disabled;
  }
}
function toggleBattleAuto(kind){
  if(!run||run.over||run.paused)return;
  if(kind==='autoMove')clearBattleTouch(true);
  sendControl(kind,{on:!run[kind][mySlot()]});
  renderBattleAuto();
}
$('autoBtn').onclick=()=>toggleBattleAuto('autoMove');
$('skillAutoBtn').onclick=()=>toggleBattleAuto('autoSkill');
function updateHUD(){
  if(!run||run.over)return;renderUpgradeStrip();
  const alive=run.allies.filter(a=>a.hp>0),sum=Math.ceil(alive.reduce((s,a)=>s+a.hp,0));
  const boss=run.enemies.find(e=>e.boss);
  const mission=missionObjective(run.stage);
  const objective=boss?`${stageBoss(run.stage)?.name??'ボス'} HP ${Math.ceil(boss.hp)}/${Math.ceil(boss.max)}`:mission?missionText(run,mission):`残り ${Math.max(0,Math.ceil(phaseSecondsOf(run.stage)-run.phaseT))}秒（撃破 ${run.kills}）`;
  hud.textContent=(run.challenge?'チャレンジ｜':run.online?'協力｜':'ソロ｜')+(run.stage?run.stage.place+'｜':'')+`フェーズ ${run.phase}/${wavesFor(run.stage,run.challenge).length}｜${objective}｜味方 ${alive.length}/${run.allies.length}（HP計 ${sum}）${run.challenge?`｜🪙 ${run.coins}`:''}`;
  const group=run.allies.filter(a=>a.owner===mySlot()&&a.hp>0),a=manualUnit(run,mySlot()),box=$('battleUnits');
  const key=group.map(b=>b.idx).join(',')+':'+(a?.idx??'');
  if(box.dataset.selection!==key){
    box.dataset.selection=key;
    box.replaceChildren();
    for(const b of group){
      const button=document.createElement('button');
      button.className='chip'+(b===a?' sel':'');button.textContent=displayName(b.c);button.type='button';
      button.title=fullDisplayName(b.c)+' '+b.rar+(b.level?' '+b.level+'凸':'')+((b.studentLevel||1)>1?' Lv.'+b.studentLevel:'');
      button.setAttribute('aria-label',button.title+' '+elementLabel(b.c)+'属性');
      if(b.rar==='SSR')button.classList.add('rar-SSR');
      const mark=document.createElement('small');mark.className='element-'+b.c.element;mark.textContent=elementLabel(b.c);button.appendChild(mark);
      button.onclick=()=>{clearBattleTouch(true);sendControl('select',{idx:b.idx});};
      box.appendChild(button);
    }
  }
  renderBattleAuto();
  const skill=$('skillBtn');
  const skillLabel=a?`${a.c.active.name} ${a.skillCd>0?Math.ceil(a.skillCd)+'秒':'発動'}`:'操作キャラなし';
  if(skill.textContent!==skillLabel){skill.textContent=skillLabel;skill.setAttribute('aria-label',skillLabel);}
  const skillDisabled=!a||run.paused||a.skillCd>0;
  if(skill.disabled!==skillDisabled)skill.disabled=skillDisabled;
  const skillTip=a?`${a.c.active.desc}｜クールタイム ${SKILL_COOLDOWN}秒`:'';
  if(skill.title!==skillTip)skill.title=skillTip;
}
$('skillBtn').onclick=()=>sendControl('skill');
$('pullBtn').onclick=()=>pull(false);
$('pullTenBtn').onclick=()=>pull(false,10);
$('pullLimitedTenBtn').onclick=()=>pull(true,10);
$('pullLimitedBtn').onclick=()=>pull(true);
cvs.addEventListener('pointerdown',e=>{
  if(!run||run.paused||run.over||run.autoMove[mySlot()]||(e.pointerType==='mouse'&&e.button!==0))return;
  const a=manualUnit(run,mySlot()),p=worldPoint(e);
  if(!a||p.x<0||p.x>WW()||p.y<0||p.y>WH())return;
  if(controlScheme==='drag'&&Math.hypot(p.x-a.x,p.y-a.y)<=DRAG_GRAB_R){
    if(dragControl)return;
    dragControl={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,follow:true,px:p.x,py:p.y};
    refreshFollow();
    paintMoveStick();
  }else if(p.y>=zoneTop()){
    if(dragControl||controlScheme==='drag')return;
    dragControl={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
    paintMoveStick();
  }
  // 画面の上の部分をタップしても何もしない（狙いの操作はなし）
  cvs.setPointerCapture?.(e.pointerId);
});
cvs.addEventListener('pointermove',e=>{
  if(!run||run.paused||run.over)return;
  const p=worldPoint(e);
  if(dragControl?.id===e.pointerId&&dragControl.follow){
    dragControl.px=p.x;dragControl.py=p.y;refreshFollow();
  }else if(dragControl?.id===e.pointerId){
    const vector=stickVector(e.clientX-dragControl.x,e.clientY-dragControl.y);
    if((dragControl.dx||dragControl.dy)&&!vector.dx&&!vector.dy)sendControl('moveStop');
    Object.assign(dragControl,vector);paintMoveStick();
  }
});
function releasePointer(e){
  if(dragControl?.id===e.pointerId)clearMoveStick(true);
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])cvs.addEventListener(event,releasePointer);
function controlPulse(now){
  if(!run||run.paused||run.over||run.autoMove[mySlot()]){if(dragControl)clearBattleTouch();return;}
  if(now-lastControlSend<55)return;
  lastControlSend=now;
  refreshFollow();
  if(dragControl&&(dragControl.dx||dragControl.dy))sendControl('move',{dx:dragControl.dx,dy:dragControl.dy});
}

// 削除対象は進行データだけ。音量・フレンド・表示名など他の保存キーには触れない。
const SAVE_RESET_KEYS=['dd_save_pre_unique_roster','dd_save'];
function saveResetReady(){
  return $('saveResetOv').classList.contains('show')&&$('saveResetInput').value.trim()==='削除'&&!run&&!N.mode;
}
function openSaveReset(){
  if(run||N.mode||!$('settingsOv').classList.contains('show'))return;
  $('saveResetInput').value='';$('saveResetError').textContent='';$('saveResetConfirm').disabled=true;
  $('settingsOv').classList.remove('show');$('saveResetOv').classList.add('show');
  $('saveResetTitle').focus?.();
}
function cancelSaveReset(){
  $('saveResetInput').value='';$('saveResetConfirm').disabled=true;
  $('saveResetOv').classList.remove('show');$('settingsOv').classList.add('show');$('saveResetOpen').focus?.();
}
function confirmSaveReset(){
  if(!saveResetReady())return;
  const previous=new Map();
  try{
    for(const key of SAVE_RESET_KEYS)previous.set(key,gameStorage.getItem(key));
    for(const key of SAVE_RESET_KEYS){
      gameStorage.removeItem(key);
      if(gameStorage.getItem(key)!==null)throw new Error('save reset failed');
    }
  }catch{
    for(const [key,value] of previous)if(value!==null)try{gameStorage.setItem(key,value);}catch{}
    $('saveResetError').textContent='セーブを削除できませんでした。ブラウザの保存設定を確認してください。';
    return;
  }
  $('saveResetConfirm').disabled=true;
  location.reload();
}
$('saveResetOpen').onclick=openSaveReset;
$('saveResetInput').oninput=()=>{$('saveResetConfirm').disabled=!saveResetReady();};
$('saveResetConfirm').onclick=confirmSaveReset;
$('saveResetCancel').onclick=cancelSaveReset;
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('saveResetOv').classList.contains('show'))cancelSaveReset();});

for(const name of ['training','gacha','catalog','achievements','mail','friend','settings']){
  const screen=$(name+'Ov'),entry=$(name+'Btn');
  entry.onclick=()=>{
    if(run||N.mode)return;
    if(name==='mail'){openMailId=null;$('mailStatus').textContent='';renderSchoolMail();}
    if(name==='achievements')$('achievementNotice').textContent='';
    $('menuOv').classList.remove('show');screen.classList.add('show');screen.scrollTop=0;
    renderMenu();$(name+'Title').focus?.();
    if(name==='friend')N.withReady(()=>N.refresh());
  };
  $(name+'Back').onclick=()=>{
    screen.classList.remove('show');$('menuOv').classList.add('show');
    renderMenu();entry.focus?.();
  };
}
$('mailClaim').onclick=claimSchoolMail;
$('mailListBack').onclick=()=>{
  const index=activeSchoolMail().findIndex(m=>m.id===openMailId);
  openMailId=null;$('mailStatus').textContent='';renderSchoolMail();
  ($('mailList').children[index]??$('mailTitle')).focus?.();
};
$('challengeBtn').onclick=showChallenge;
$('challengeStart').onclick=()=>askSortieMember(startChallenge);
$('challengeHost').onclick=()=>{
  if(run||N.mode||teacherProgress().level<CHALLENGE_LEVEL)return;
  N.challenge=true;N.mission=null;N.show();N.createRoom();
};
$('challengeBack').onclick=()=>{
  $('challengeOv').classList.remove('show');$('menuOv').classList.add('show');renderMenu();$('challengeBtn').focus?.();
};
$('campaignBtn').onclick=showCampaign;
$('eventBtn').onclick=()=>showEvent();
$('eventBack').onclick=()=>{
  $('eventOv').classList.remove('show');$('menuOv').classList.add('show');renderMenu();$('eventBtn').focus?.();
};
$('eventSortie').onclick=()=>{
  const stage=EVENT_STAGES[eventSelected];
  if(!run&&!N.mode&&!eventEnded()&&staminaStatus().amount>=EVENT_GROWTH.cost)openStory(stage,'intro',()=>askSortieMember(()=>startEvent(stage)),$('eventSortie'));
};
$('eventHost').onclick=()=>{
  if(run||N.mode||$('eventHost').disabled)return;
  askSortieMember(()=>{N.origin='event';N.challenge=false;N.mission=EVENT_STAGES[eventSelected].id;N.show();N.createRoom();});
};
$('eventReplayIntro').onclick=()=>openStory(EVENT_STAGES[eventSelected],'intro',null,$('eventReplayIntro'));
$('eventReplayOutro').onclick=()=>{
  if(eventSelected<eventCleared)openStory(EVENT_STAGES[eventSelected],'outro',null,$('eventReplayOutro'));
};
$('campaignBack').onclick=()=>{$('campaignOv').classList.remove('show');$('menuOv').classList.add('show');renderMenu();};
function openQuest(){
  const stage=campaignStage(selectedMission);
  if(!stage||campaignIndex(stage.id)>campaignSave.cleared)return;
  $('questTitle').textContent=stage.title;
  $('questBrief').textContent=$('missionBrief').textContent;
  $('questReward').textContent=$('missionReward').textContent;
  $('questRating').textContent=$('missionRatingInfo').textContent;
  $('questSolo').textContent=$('missionSolo').textContent;
  $('questSolo').disabled=$('missionSolo').disabled;
  $('questHost').disabled=$('missionHost').disabled;
  $('questOv').classList.add('show');
  $('questSolo').focus?.({preventScroll:true});
}
function closeQuest(){$('questOv').classList.remove('show');}
$('questSolo').onclick=()=>{closeQuest();$('missionSolo').click();};
$('questHost').onclick=()=>{closeQuest();$('missionHost').click();};
$('questClose').onclick=closeQuest;
$('missionSolo').onclick=()=>{
  const stage=campaignStage(selectedMission);
  if(!run&&!N.mode&&stage&&campaignIndex(stage.id)<=campaignSave.cleared)
    openStory(stage,'intro',()=>{if(selectedMission===stage.id)askSortieMember(startMission);},$('missionSolo'));
};
$('missionHost').onclick=()=>{
  const s=campaignStage(selectedMission);
  if(!s||campaignIndex(s.id)>campaignSave.cleared||N.mode||staminaStatus().amount<sortieCost(s))return;
  askSortieMember(()=>{N.origin='campaign';N.challenge=false;N.mission=s.id;N.show();N.createRoom();});
};
// マルチプレイ：部屋番号を入れて参加（ロビーを開いて、そのまま部屋に入る）
$('mpJoin').onclick=()=>{
  if(run||N.mode)return;
  const code=$('mpCode').value.trim();
  if(!/^[0-9]{8}$/.test(code)){$('mpCode').focus?.();return;}
  N.origin='campaign';N.challenge=false;N.mission=null;
  $('friendOv').classList.remove('show');
  N.show();
  $('joinIn').value=code;
  N.join(code);
};
$('netMissionSelect').onchange=()=>{
  if(N.role!=='host'||N.mode!=='waiting'||!N.mission)return;
  const current=coopStage(N.mission),next=coopStage($('netMissionSelect').value);
  if(breakStage(current?.id)){
    if(!breakStage(next?.id)||next.element!==current.element||next.tier>commonBreakTier(next,N)){N.render();return;}
    N.mission=next.id;N.broadcastRoster();return;
  }
  if(drillStage(current?.id)){
    if(!drillStage(next?.id)||next.tier>Math.min(drillUnlocked,...[...N.peers.values()].map(p=>p.drillUnlocked))){N.render();return;}
    N.mission=next.id;N.broadcastRoster();return;
  }
  if(!current||!next||next.training||!!next.event!==!!current.event||coopStageIndex(next)>N.available(next)){N.render();return;}
  N.mission=next.id;N.broadcastRoster();
};
$('campRetreat').onclick=()=>{
  if(!run||(!run.stage&&!run.challenge)||run.online||!confirm('この作戦から撤退しますか？'))return;
  save();$('cardOv').classList.remove('show');if(run.challenge)afterChallenge();else if(run.stage?.event)afterEvent();else if(run.stage?.training)afterFacility();else afterCampaign(run);
};
$('retryBtn').onclick=()=>{
  if(run?.challenge){
    if(run.online&&N.role==='host'){N.resumeCampaignRoom();return;}
    if(run.online)N.leave(true);
    afterChallenge();return;
  }
  if(run?.stage){
    if(run.online&&N.role==='host'){N.resumeCampaignRoom();return;}
    const result=run;
    if(result.stage.event){
      if(result.online){
        N.leave(true);
        eventSelected=Math.min(result.stage.index+(result.won?1:0),eventCleared,EVENT_STAGES.length-1);
        showEvent(true);
      }else afterEvent();
      return;
    }
    if(result.stage.training){if(N.mode){N.leave(true);$('menuOv').classList.remove('show');}afterFacility();return;}
    if(N.mode){N.leave(true);$('menuOv').classList.remove('show');}
    afterCampaign(result);return;
  }
  if(N.mode){N.leave(true);return;}
  $('overOv').classList.remove('show');hud.style.display='none';
  run=null;fightUI(false);renderMenu();$('menuOv').classList.add('show');
};
$('facilityBtn').onclick=showFacility;
$('facilityBack').onclick=()=>{$('facilityOv').classList.remove('show');$('menuOv').classList.add('show');renderMenu();$('facilityBtn').focus?.();};
$('drillDifficulty').onchange=()=>{drillSelected=Math.min(validDrillUnlock(Number($('drillDifficulty').value)),drillUnlocked);$('drillSkipResult').textContent='';renderStudentTraining();};
$('facilitySolo').onclick=()=>askSortieMember(startFacility);
// 突破スキップ（星3のキャラだけ。スタミナは通常どおり使う）
for(const el of ['fire','water','wood']){
  const cap=el[0].toUpperCase()+el.slice(1);
  $('breakDifficulty'+cap).onchange=()=>{breakSelected[el]=Math.min(validDrillUnlock(Number($('breakDifficulty'+cap).value)),breakUnlocked[el]);$('breakSkipResult').textContent='';renderStudentTraining();};
  $('breakCount'+cap).oninput=renderStudentTraining;
  $('breakSkip'+cap).onclick=()=>{
    const name=netParty(party)[0],n=Number($('breakCount'+cap).value)||1,r=skipBreak(name,el,n);
    if(!r){$('breakSkipResult').textContent='スキップできませんでした。';return;}
    $('breakSkipResult').textContent=`${displayName(charOf(name))}：${r.done}回スキップ、${BREAK_MATERIAL_LABELS[el]} ＋${r.amount}、強化経験値 ＋${r.result.gain}`;
    renderStudentTraining();
  };
  $('breakQuest'+cap).onclick=()=>askSortieMember(()=>startBreakQuest(el));
  $('breakHost'+cap).onclick=()=>{if(run||N.mode||staminaStatus().amount<DRILL_GROWTH.cost)return;askSortieMember(()=>{N.origin='facility';N.challenge=false;N.mission=selectedBreak(el).id;N.show();N.createRoom();});};
}
$('facilitySkip').onclick=()=>{
  const name=drillSkipper(),n=Math.max(1,Number($('drillSkipCount').value)||1),r=skipDrill(name,n);
  if(!r){$('drillSkipResult').textContent='スキップできませんでした。';return;}
  $('drillSkipResult').textContent=`${displayName(charOf(name))}：戦闘をスキップして経験値の書 ＋${r.books}`+(r.done<n?'（スタミナが足りず途中まで）':'');
  renderStudentTraining();
};
$('facilityHost').onclick=()=>{if(run||N.mode||staminaStatus().amount<DRILL_GROWTH.cost)return;askSortieMember(()=>{N.origin='facility';N.challenge=false;N.mission=selectedDrill().id;N.show();N.createRoom();});};
$('hostBtn').onclick=()=>N.createRoom();
$('joinBtn').onclick=()=>N.join($('joinIn').value.trim());
$('netStart').onclick=()=>N.launch();
$('netName').onchange=()=>{netStorage('dd_net_name',N.name());if(N.role==='host'&&N.mode==='waiting')N.broadcastRoster();};
$('friendRefresh').onclick=()=>N.withReady(()=>N.refresh());
$('addFriend').onclick=()=>N.request();
$('copyFriend').onclick=async()=>{try{await navigator.clipboard.writeText(N.id);N.status('フレンドコードをコピーしました。');}catch{N.status('フレンドコード：'+N.id);}};
$('netBack').onclick=()=>{const from=N.origin;N.leave(true);if(from==='facility')showFacility();else if(from==='campaign')showCampaign();else if(from==='event')showEvent(true);};
$('netExit').onclick=()=>{const stage=run?.stage??coopStage(N.mission);N.leave(true);if(stage?.event){eventSelected=Math.min(stage.index,eventCleared);showEvent(true);}};
addEventListener('pagehide',()=>{N.room?.destroy();N.peer?.destroy();});
addEventListener('pageshow',e=>{if(e.persisted&&$('netOv').classList.contains('show'))N.show();});
let last=performance.now(),refreshAt=0;
// 戦闘の速さ（1〜4倍）。1回の描画で戦闘の更新をその回数だけ進める。
let battleSpeed=Math.min(4,Math.max(1,Number(gameStorage.getItem('dd_speed'))||1));
function renderBattleSpeed(){
  $('speedState').textContent=battleSpeed+'×';
  $('speedBtn').setAttribute('aria-label','戦闘の速さ '+battleSpeed+'倍');
}
function setBattleSpeed(v){
  battleSpeed=v;
  try{gameStorage.setItem('dd_speed',String(v));}catch{}
  renderBattleSpeed();
}
$('speedBtn').onclick=()=>setBattleSpeed(battleSpeed%4+1);
$('battleMenuBtn').onclick=()=>toggleBattleMenu();
$('battleMenuClose').onclick=()=>toggleBattleMenu(false);
renderBattleSpeed();
// 1フレームの処理で例外が出ても画面の更新を止めない。エラー内容は画面上に出す（原因調査用）。
let errShown=0;
function showFrameError(e){
  if(errShown++>=3)return;
  let box=document.getElementById('frameErrBox');
  if(!box){box=document.createElement('div');box.id='frameErrBox';
    box.style.cssText='position:fixed;left:4px;right:4px;top:4px;z-index:99999;background:rgba(40,0,0,.9);color:#ffb0b0;font:11px/1.35 monospace;padding:6px;border-radius:6px;white-space:pre-wrap;pointer-events:none;max-height:40vh;overflow:hidden';
    document.body.appendChild(box);}
  box.textContent+=`[${new Date().toLocaleTimeString()}] ${e&&e.message||e}\n${(e&&e.stack||'').split('\n').slice(0,3).join('\n')}\n`;
}
function frame(now){
  try{frameBody(now);}catch(e){showFrameError(e);}
  requestAnimationFrame(frame);
}
function frameBody(now){
  const dt=Math.max(0,Math.min(0.05,(now-last)/1000));last=now;
  if(run&&!run.paused&&!run.over&&N.role!=='guest'&&!battleMenuOpen){
    for(let i=0;i<battleSpeed&&!run.paused&&!run.over;i++)update(dt);
    updateHUD();
  }
  else if(run)tickBlastImpacts(run,dt);
  if(run?.online&&N.role==='guest')stepUnits(run,dt);
  autoPickCard();
  controlPulse(now);N.pulse(now);AUDIO.tick(run&&!run.over?(run.bossStarted?'boss':'battle'):'menu');
  if(now>=refreshAt){
    refreshAt=now+5500;
    if($('facilityOv').classList.contains('show'))renderStudentTraining();
    if($('campaignOv').classList.contains('show'))renderCampaignStamina();
    if($('eventOv').classList.contains('show'))renderEventSortie();
    if(N.mode==='waiting'&&eventStage(N.mission))N.render();
    if($('oddsOv').classList.contains('show')&&$('oddsOv').dataset.active!==(activeBanner()?.id??''))renderOdds();if(($('netOv').classList.contains('show')||$('friendOv').classList.contains('show'))&&!N.mode)N.refresh();
    challengeExpired();
    if($('gachaOv').classList.contains('show')){
      if(previewEnded()&&$('gachaPreviewNote').dataset.ended!=='true')renderMenu();
      else renderLimited();
    }
    if($('challengeOv').classList.contains('show')&&$('challengeOv').dataset.month!==String(rewardMonth())){
      $('challengeOv').dataset.month=String(rewardMonth());renderChallenge();
    }
  }
  draw();
}
addEventListener('blur',()=>clearBattleTouch(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearBattleTouch(true);});
addEventListener('resize',()=>{
  const beforeW=W,beforeH=H;
  clearBattleTouch(true);resize();
  if(run&&!run.online){
    run.moves.fill(null);run.aim.fill(null);run.lastPoint.fill(null);
    if(W===beforeW&&H===beforeH)return;
    const scaleX=roamMission()?ROAM_SCALE_X:WORLD_SCALE_X,scaleY=roamMission()?ROAM_SCALE_Y:WORLD_SCALE_Y;
    const shiftX=(W-beforeW)*scaleX/2,shiftY=(H-beforeH)*scaleY/2;
    for(const a of run.allies){a.x=clamp(a.x+shiftX,18,WW()-18);a.y=clamp(a.y+shiftY,18,WH()-18);streetUnstick(a);}
    for(const e of run.enemies){e.x+=shiftX;e.y+=shiftY;if(!e.flying)streetUnstick(e,e.r);}
    const next=makeCover();next.forEach((w,i)=>w.hp=run.cover[i]?.hp??w.hp);run.cover=next;
    run.bullets=[];run.enemyShots=[];run.blastImpacts=[];
  }
});
// タイトルは1回タップで進む。タップすると音を有効にして、2秒待ってから学園へ移る（待っている間は再タップを受けない）。
let titleEntering=null;
function enterCampus(){
  const title=$('titleOv'),home=$('menuOv');
  if(!title.classList.contains('show')||GACHA_PREVIEW||titleEntering)return;
  AUDIO.arm();
  $('enterAcademy').textContent='学園へ向かっています…';
  titleEntering=setTimeout(()=>{
    titleEntering=null;
    $('enterAcademy').textContent='TAP TO START';
    title.classList.remove('show');
    home.classList.add('show');
    home.scrollTop=0;
    $('homeTitle').focus?.({preventScroll:true});
    maybeStartTutorial();
    maybeShowLoginBonus();
  },2000);
}
$('titleOv').onclick=enterCampus;
// Reload the newest build: bypass cached copies with a timestamp query.
$('titleUpdate').onclick=e=>{
  e.stopPropagation();
  const u=shareUrl();
  if(u)location.replace(u+'?v='+Date.now());else location.reload();
};
if(!GACHA_PREVIEW)N.init();
setupSound();
renderMenu();
if(GACHA_PREVIEW){
  $('titleOv').classList.remove('show');
  $('menuOv').classList.remove('show');
  $('gachaOv').classList.add('show');
  $('gachaTitleTap').textContent='ガチャお試し';
  $('gachaPreviewNote').hidden=false;
  $('gachaBack').textContent='通常版へ';
  $('gachaBack').onclick=()=>location.replace(location.pathname);
}
requestAnimationFrame(frame);

