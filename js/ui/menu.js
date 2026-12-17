// 出撃メンバーの枠で、立ち絵の代わりに使うミニキャラ
const PARTY_MINI_ART={braid:'assets/images/fubuki-mini/front.webp'};
// 出撃キャラの選択画面で使う、ミニキャラ（ふぶきは斜め向き）
const PICK_MINI_ART={braid:'assets/images/party-mini/braid-pick.webp?v=0.7.281'};
// ---- メニュー ----
function renderMenu(){renderMenuStamina();$("upgradeStrip").replaceChildren();
  renderMailBadge();
  renderAchievements();
  $('eventHomeHint').textContent=eventEnded()?'開催終了（12/25 0:00に終了）':EVENT_NAME+' · '+eventCleared+' / '+EVENT_STAGES.length;
  renderPromotion();
  renderTeacher();
  const challengeUnlocked=teacherProgress().level>=CHALLENGE_LEVEL;
  $('challengeHomeHint').textContent=challengeUnlocked?'月替わりの段階報酬':'先生Lv.10で解放';
  $('challengeBtn').dataset.locked=String(!challengeUnlocked);
  $('coinTxt').textContent=numJP(coins);
  $('catalogHomeHint').textContent=`所持 ${owned.length} / ${CHARS.length}人`;
  if($('catalogOv').classList.contains('show'))renderCatalog();
  $('gachaCoins').textContent=`所持コイン：${GACHA_PREVIEW?coins.toLocaleString('ja-JP'):coins}｜恒常チケット：${normalTickets}枚｜限定チケット：${limitedTickets}枚`;
  if(GACHA_PREVIEW){
    const note=$('gachaPreviewNote'),ended=previewEnded();
    note.dataset.ended=String(ended);
    note.textContent=ended?'ガチャお試し期間は終了しました。':'ガチャお試し中：結果は通常セーブに保存されません。12/12 23:59まで（日本時間）。';
  }
  $('homeParty').textContent='出撃キャラ（アイコンを押して変更）';
  $('skipSortiePick').checked=skipSortiePick;
  $('controlScheme').value=controlScheme;
  $('homePartyNames').textContent=party.map(id=>displayName(charOf(id))).join(' ／ ');
  const figures=$('campusParty'),key=JSON.stringify(party);
  if(figures.dataset.members!==key){
    figures.dataset.members=key;
    const slots=Array.from({length:1},(_,i)=>{
      const slot=document.createElement('span'),c=charOf(party[i]);
      slot.className='campus-member'+(c?'':' vacancy');slot.dataset.element=c?.element??'';
      if(c){
        const im=skinThumb(c.skin);
        im.src='assets/images/party-mini/'+c.skin+'.webp';im.classList.add('party-face');
        if(im.children.length)im.children[0].alt='';
        else im.alt='';
        slot.appendChild(im);
      }
      else slot.textContent='＋';
      return slot;
    });
    figures.replaceChildren(...slots);
  }
  const art=$('campusBanner'),source=$('titleArt').getAttribute('src');
  if(source&&!art.getAttribute('src'))art.setAttribute('src',source);
  if(rosterMigrated){
    $('rosterMigration').hidden=false;
    $('rosterMigration').textContent='旧ガチャ版は統合しました。凸・ピースは引き継ぎ、旧SSRは同じ武器種の新SSRに移行しています。';
  }
  $('pullBtn').disabled=!!recruit||previewEnded()||!pullPayment(false,1);
  $('pullTenBtn').disabled=!!recruit||previewEnded()||!pullPayment(false,10);
  $('gachaPity').textContent=gachaPityText(null);
  renderLimited();
  renderGear();
  renderLimits();
  if($('facilityOv').classList.contains('show'))renderStudentTraining();
}
function renderLimits(){
  const list=$('limitList'),rows=[];
  const ready=id=>(limitPieces[id]||0)>0&&(limitLevels[id]||0)<LIMIT_MAX;
  const names=[...owned].sort((a,b)=>Number(ready(b))-Number(ready(a)));
  const count=names.filter(ready).length;
  $('limitSummary').textContent=count?'限界突破（'+count+'人が強化可能）':'限界突破（凸）';
  $('limitAll').disabled=!count;
  for(const id of names){
    const c=charOf(id),level=limitLevels[id]||0,pieces=limitPieces[id]||0,promoted=id===promotedStarter,trained=studentLevelOf(studentLevels[id]);
    const row=document.createElement('div'),info=document.createElement('span'),stats=document.createElement('small'),button=document.createElement('button');
    row.className='limitRow';
    const rar=unitRarity(c,promoted,level);
    info.textContent=fullDisplayName(c)+' '+rar+' '+level+'凸';
    stats.textContent='ピース '+pieces+'個｜最大HP '+limitHP(c,level,promoted,trained)+'／基本攻撃 '+shownAttack(c,level,promoted,trained)+'／防御 '+defenseOf(c,trained);
    info.append(stats);
    if(level<LIMIT_MAX){
      const next=document.createElement('small');
      next.textContent=`${level+1}凸：HP ${limitHP(c,level+1,promoted,trained)}／攻撃 ${shownAttack(c,level+1,promoted,trained)}`;
      info.append(next);
    }
    button.className='chip';button.type='button';button.disabled=!ready(id);
    button.textContent=level>=LIMIT_MAX?'最大':'1段階強化';
    button.setAttribute('aria-label',fullDisplayName(c)+' '+(level>=LIMIT_MAX?'最大':(level+1)+'凸にする'));
    button.onclick=()=>raiseLimit(id);
    row.append(info,button);rows.push(row);
  }
  list.replaceChildren(...rows);
}
$('limitAll').onclick=()=>{
  if(!$('trainingOv').classList.contains('show'))return;
  let total=0;const done=[];
  for(const id of owned){
    const start=limitLevels[id]||0;let level=start,pieces=limitPieces[id]||0;
    while(level<LIMIT_MAX&&pieces>0){level++;pieces--;}
    if(level>start){limitLevels[id]=level;limitPieces[id]=pieces;total+=level-start;done.push(fullDisplayName(charOf(id))+' '+level+'凸');}
  }
  if(!total){$('limitResult').textContent='強化できるキャラがいません。';return;}
  save();renderMenu();
  $('limitResult').textContent=`${total}段階強化しました：`+done.join('、');
  AUDIO.fx('coin');
};
function raiseLimit(id){
  if(!$('trainingOv').classList.contains('show')||!owned.includes(id))return false;
  const level=limitLevels[id]||0,pieces=limitPieces[id]||0;
  if(level>=LIMIT_MAX||pieces<1)return false;
  limitLevels[id]=level+1;
  limitPieces[id]=pieces-1;
  save();renderMenu();
  const c=charOf(id);
  $('limitResult').textContent=fullDisplayName(c)+'が'+(level+1)+'凸になりました。';
  AUDIO.fx('coin');
  return true;
}
// ---- 育成クエスト：上から「スタミナと編成」「経験値クエスト」「突破素材クエスト」「装備依頼」----
// 描画は中身が変わったときだけ作り直す（5秒ごとの更新で画像がちらつかないように）
function renderOnce(el,key,build){
  if(el.dataset.key===key)return;
  el.dataset.key=key;
  el.replaceChildren(...build());
}
// 育成画面の枠は、立ち絵ではなく小さいミニキャラを使う（スマホでも枠からはみ出さない）
function miniArt(c){
  const im=document.createElement('img');
  im.alt='';im.decoding='async';im.loading='lazy';
  im.src='assets/images/party-mini/'+c.skin+'.webp';
  return im;
}
function studentStateText(id){
  const level=studentLevelOf(studentLevels[id]),xp=studentXP[id]||0,cap=levelCapOf(id),breaks=breaksOf(id);
  if(level>=STUDENT_LEVEL_MAX)return 'Lv.100 · 最大';
  if(level>=cap&&breaks<BREAK_STEPS)return `Lv.${level} / ${cap} · 突破待ち`;
  return `Lv.${level} / ${cap} · ${xp} / ${levelXP(level)} XP`;
}
function stateKey(team){
  return JSON.stringify([selectedDrill().id,team.map(id=>[id,studentLevels[id],studentXP[id],studentBreaks[id]||0,drillRecords(selectedDrill())[id]?.stars||0])]);
}
// 一度にスキップできる回数の上限（スタミナが足りる分まで）
const DRILL_SKIP_MAX=10;
function renderStudentTraining(){
  renderGearQuest();
  const {amount,nextIn}=staminaStatus();
  $('trainingStamina').textContent=`${staminaLabel()}`;
  $('trainingStaminaBar').max=STAMINA_CAP;$('trainingStaminaBar').value=amount;
  $('trainingRecharge').textContent=nextIn?`次の回復まで約${Math.ceil(nextIn/60000)}分`:'満タン · 1分で1回復';
  const team=netParty(party),short=amount<DRILL_GROWTH.cost,lead=team[0],stage=selectedDrill(),records=drillRecords(stage);

  // 上段：スタミナと編成
  renderOnce($('facilityRoster'),stateKey(team),()=>{
    if(!team.length){
      const e=document.createElement('div');e.className='party-card vacancy';e.textContent='＋ 出撃キャラが未選択です';
      return [e];
    }
    return team.map(id=>{
      const c=charOf(id),cell=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small');
      cell.className='party-card';cell.dataset.element=c.element;
      name.textContent=displayName(c)+(records[id]?.stars?'　'+starsText(records[id].stars):'');
      info.textContent=studentStateText(id);
      cell.append(miniArt(c),(()=>{const t=document.createElement('div');t.className='party-body';t.append(name,info);return t;})());
      return cell;
    });
  });

  // 経験値クエスト：演習（スタミナ・編成条件）と、経験値の書
  $('drillCost').textContent=`消費スタミナ ${DRILL_GROWTH.cost}`;
  const picker=$('drillDifficulty');
  renderOnce(picker,String(drillUnlocked),()=>DRILL_STAGES.map(s=>{
    const o=document.createElement('option');o.value=String(s.tier);o.disabled=s.tier>drillUnlocked;
    o.textContent=DRILL_LABELS[s.tier]+'｜経験値の書 '+s.books+'冊'+(o.disabled?'（未解放）':'');return o;
  }));
  picker.value=String(stage.tier);
  $('drillXP').textContent=`クリアで経験値の書 ＋${stage.books}冊 / プレイヤー`;
  $('drillDifficultyInfo').textContent=stage.tier===4?'最高難易度':`クリアで次の難易度を解放（敵HP：初級の${[1,1.5,2.5,4,6][stage.tier]}倍）`;
  $('facilitySolo').disabled=$('facilityHost').disabled=short||!team.length;
  $('facilitySolo').textContent=short?'スタミナ不足':'1人で演習';
  const skipper=drillSkipper();
  const skipOk=!!skipper&&!run&&!N.mode&&!short;
  const slider=$('drillSkipCount'),maxN=Math.max(1,Math.min(DRILL_SKIP_MAX,Math.floor(amount/DRILL_GROWTH.cost)));
  slider.max=maxN;if(Number(slider.value)>maxN)slider.value=maxN;
  slider.disabled=!skipOk;
  const n=Math.min(Number(slider.value)||1,maxN);
  $('drillSkipLabel').textContent=`スキップ回数 ${n}回（スタミナ ${n*DRILL_GROWTH.cost} 消費）`;
  $('facilitySkip').disabled=!skipOk;
  $('facilitySkip').textContent=skipOk?`戦いをスキップ（経験値の書 ＋${n*stage.books}）`:
    (skipper?'スタミナ不足':'星3を取るとスキップできます');
  $('expBookInfo').textContent=`経験値の書：所持 ${expBooks}冊（使うと好きなキャラに経験値 ＋${EXP_BOOK_XP}）`;
  renderOnce($('expMemberList'),JSON.stringify([stateKey(team),expBooks]),()=>team.map(id=>{
    const c=charOf(id),level=studentLevelOf(studentLevels[id]),xp=studentXP[id]||0,cap=levelCapOf(id),atCap=level>=cap,maxed=level>=STUDENT_LEVEL_MAX;
    const row=document.createElement('div'),body=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small'),progress=document.createElement('progress'),btn=document.createElement('button');
    row.className='member-row';row.dataset.element=c.element;body.className='party-body';
    name.textContent=displayName(c);
    info.textContent=studentStateText(id);
    progress.max=atCap?1:levelXP(level);progress.value=maxed?1:atCap?0:xp;
    progress.setAttribute('aria-label',fullDisplayName(c)+'の経験値');
    body.append(name,info,progress);
    btn.type='button';btn.className='btn';
    btn.textContent=`経験値の書を使う（所持 ${expBooks}）`;
    btn.disabled=expBooks<1||level>=cap;
    btn.onclick=()=>{const r=useExpBook(id);if(r){$('expResult').textContent=`${fullDisplayName(c)}に経験値 ＋${EXP_BOOK_XP} を付与しました。`;renderStudentTraining();}};
    row.append(miniArt(c),body,btn);
    return row;
  }));

  // 突破素材クエスト（属性ごと）：演習と同じスタミナ・編成条件
  $('breakMaterials').textContent=`突破素材：火の結晶 ${breakMaterials.fire}｜水の結晶 ${breakMaterials.water}｜木の結晶 ${breakMaterials.wood}`;
  for(const el of ['fire','water','wood']){
    const cap=el[0].toUpperCase()+el.slice(1),label=BREAK_LABELS[el];
    const boss=$('breakQuest'+cap),skip=$('breakSkip'+cap),host=$('breakHost'+cap),picker=$('breakDifficulty'+cap),stage=selectedBreak(el);
    renderOnce(picker,String(breakUnlocked[el]),()=>BREAK_TIERS[el].map(s=>{
      const o=document.createElement('option');o.value=String(s.tier);o.disabled=s.tier>breakUnlocked[el];
      o.textContent=DRILL_LABELS[s.tier]+'｜結晶 '+s.materials+'個'+(o.disabled?'（未解放）':'');return o;
    }));
    picker.value=String(stage.tier);
    boss.disabled=host.disabled=short||!team.length;
    boss.textContent=short?'スタミナ不足':label+'のボスに出撃（消費7）';
    const ok=!!lead&&breakRecord(lead,stage)?.stars===3&&!run&&!N.mode&&!short;
    const count=$('breakCount'+cap),max=Math.max(1,Math.min(10,Math.floor(amount/DRILL_GROWTH.cost)));
    count.max=max;if(Number(count.value)>max)count.value=max;count.disabled=!ok;
    const n=Math.max(1,Number(count.value)||1);
    skip.disabled=!ok;skip.textContent=ok?`スキップ ${n}回（結晶＋${n*stage.materials}）`:`${label}の突破（星3で解放）`;
  }
  renderOnce($('breakMemberList'),JSON.stringify([stateKey(team),breakMaterials]),()=>team.map(id=>{
    const c=charOf(id),level=studentLevelOf(studentLevels[id]),cap=levelCapOf(id),breaks=breaksOf(id),atCap=level>=cap,maxed=level>=STUDENT_LEVEL_MAX;
    const row=document.createElement('div'),body=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small');
    row.className='member-row';row.dataset.element=c.element;body.className='party-body';
    name.textContent=displayName(c);
    if(maxed)info.textContent='育成済み（Lv.100）';
    else if(atCap&&breaks<BREAK_STEPS)info.textContent=`Lv.${cap}で上限 · ${BREAK_MATERIAL_LABELS[c.element]}の突破素材で上限を開放`;
    else info.textContent=`Lv.${level} / ${cap} · 上限のLv.${cap}に育つと突破できます`;
    body.append(name,info);
    row.append(miniArt(c),body);
    if(atCap&&!maxed&&breaks<BREAK_STEPS){
      const cost=BREAK_COSTS[breaks],have=breakMaterials[c.element]||0,btn=document.createElement('button');
      btn.type='button';btn.className='btn';
      btn.textContent=`レベル突破（${BREAK_MATERIAL_LABELS[c.element]} ${have}/${cost}）`;
      btn.disabled=!canBreakStudent(id);
      btn.onclick=()=>{if(breakStudent(id)){$('breakResult').textContent=`${fullDisplayName(c)}がレベル突破し、上限がLv.${levelCapOf(id)}になりました。`;renderStudentTraining();}};
      row.append(btn);
    }
    return row;
  }));
}
$('facilityParty').onclick=()=>askSortieMember(()=>renderStudentTraining(),true);
// 出撃キャラは、ステージを選んだあとに1人だけ選ぶ（編成画面はなし）
const RARITY_ORDER={SSR:0,SR:1,R:2};
let pickNext=null;
// 選択画面の絞り込み・並び替え（開くたびに、その時の選択を使う）
function pickFilters(){
  return {sort:$('pickSort').value,rar:$('pickRar').value,el:$('pickEl').value,wpn:$('pickWpn').value};
}
// 武器の絞り込みは、キャラが使う武器種から自動で作る（武器種を増やせば選択肢も増える）
function fillWeaponFilter(){
  const sel=$('pickWpn'),keep=sel.value;
  const kinds=new Set(CHARS.map(c=>c.wpn));
  const opts=[new Option('すべて','')];
  for(const k of Object.keys(WEAPONS))if(kinds.has(k))opts.push(new Option(WEAPONS[k].short,k));
  sel.replaceChildren(...opts);
  sel.value=keep;
}
fillWeaponFilter();
function renderPickList(){
  const f=pickFilters(),list=$('pickList');
  const lvOf=n=>studentLevelOf(studentLevels[n]);
  // 特別推薦状で昇格したキャラは、昇格後のレア度（SSR）で表示・並べ替え・絞り込みをする
  const rarOf=c=>unitRarity(c,c.name===promotedStarter);
  const shown=owned.filter(n=>{
    const c=charOf(n);
    return (!f.rar||rarOf(c)===f.rar)&&(!f.el||c.element===f.el)&&(!f.wpn||c.wpn===f.wpn);
  }).sort((a,b)=>{
    const ca=charOf(a),cb=charOf(b);
    const byName=displayName(ca).localeCompare(displayName(cb),'ja');
    if(f.sort==='level')return lvOf(b)-lvOf(a)||byName;
    if(f.sort==='name')return byName;
    return RARITY_ORDER[rarOf(ca)]-RARITY_ORDER[rarOf(cb)]||lvOf(b)-lvOf(a)||byName;
  });
  list.replaceChildren();
  for(const n of shown){
    const c=charOf(n),b=document.createElement('button');
    b.className='chip charChip pick-rar-'+rarOf(c)+(party[0]===n?' sel':'');
    const label=document.createElement('span');label.className='char-name';label.textContent=displayName(c);
    const rar=document.createElement('small');rar.className='roster-rarity';rar.textContent=rarOf(c);
    const lv=document.createElement('small');lv.className='roster-level';lv.textContent='Lv.'+lvOf(n);
    const element=document.createElement('small');element.className='element-'+c.element;element.textContent=elementLabel(c)+'属性 ・ '+(WEAPONS[c.wpn]?.short??c.wpn);
    // 出撃キャラの選択ボタンは、ふぶきだけ斜めを向いたミニキャラを使う（立ち絵は使わない）
    const thumb=PICK_MINI_ART[c.skin]?Object.assign(document.createElement('img'),{alt:'',decoding:'async',src:PICK_MINI_ART[c.skin]}):skinThumb(c.skin);
    b.append(thumb,label,rar,lv,element);
    b.onclick=()=>{
      party=[n];save();
      $('pickOv').classList.remove('show');
      pickNext?.();
    };
    list.appendChild(b);
  }
  $('pickCount').textContent=shown.length?`${shown.length}人`:'該当するキャラがいません';
}
function askSortieMember(next,force=false){
  if(run)return;
  // 事前に設定したキャラで、選択画面を出さずに出撃する（ホームからの変更は必ず選べる）
  if(!force&&skipSortiePick&&party.length===1&&owned.includes(party[0])){next();return;}
  pickNext=next;
  renderPickList();
  $('pickOv').classList.add('show');
  $('pickList').querySelector('button')?.focus?.({preventScroll:true});
}
for(const id of ['pickSort','pickRar','pickEl','pickWpn'])$(id).onchange=renderPickList;
$('pickCancel').onclick=()=>$('pickOv').classList.remove('show');
// ホーム画面から出撃キャラを事前に決める（選ぶだけで、出撃はしない）
$('campusParty').onclick=()=>askSortieMember(()=>renderMenu(),true);
$('skipSortiePick').onchange=e=>{skipSortiePick=e.target.checked;save();};
$('controlScheme').onchange=e=>{controlScheme=e.target.value==='drag'?'drag':'stick';save();};
let catalogCharacter=null,catalogScroll=0,catalogReturn=null;
function catalogRarity(c){return unitRarity(c,c.name===promotedStarter);}
let catalogTab='chars';
function renderMonsterCatalog(){
  const list=$('monsterList');list.replaceChildren();
  $('catalogCount').textContent=`${MONSTERS.length}種`;
  for(const m of MONSTERS){
    const card=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small'),img=new Image();
    card.className='monster-card';img.alt='';img.loading='lazy';img.decoding='async';img.src=m.art;
    name.textContent=m.name;info.textContent=`${m.tier}・${m.group}・${m.move}｜攻撃：${m.attack}`;
    card.append(img,name,info);list.append(card);
  }
}
function renderCatalog(){
  const monsters=catalogTab==='monsters';
  $('catalogTabChar').setAttribute('aria-pressed',String(!monsters));
  $('catalogTabMon').setAttribute('aria-pressed',String(monsters));
  $('catalogRarityBox').hidden=monsters;$('catalogList').hidden=monsters;$('monsterList').hidden=!monsters;
  if(monsters){renderMonsterCatalog();return;}
  const filter=$('catalogFilter').value||'all',list=$('catalogList');
  const choices=CHARS.filter(c=>filter==='all'||catalogRarity(c)===filter);
  if(!choices.some(c=>c.name===catalogCharacter))catalogCharacter=choices[0]?.name??null;
  $('catalogCount').textContent=`${choices.length}人 ｜ タップで詳細`;
  list.replaceChildren();
  for(const c of choices){
    const b=document.createElement('button'),name=document.createElement('strong'),tag=document.createElement('small');
    b.type='button';b.className='chip catalog-pick';b.dataset.id=c.name;b.dataset.rarity=catalogRarity(c);
    // 図鑑の一覧は、ふぶきだけ斜め向きのミニキャラ（出撃選択と同じ絵）
    const thumb=PICK_MINI_ART[c.skin]?Object.assign(document.createElement('img'),{src:PICK_MINI_ART[c.skin]}):skinThumb(c.skin);thumb.alt='';thumb.loading='lazy';
    name.textContent=displayName(c);tag.textContent=catalogRarity(c)+'・'+(owned.includes(c.name)?'所持':'未所持');
    b.append(thumb,name,tag);
    b.onclick=()=>openCatalogDetail(c.name,b);
    list.appendChild(b);
  }
}
function openCatalogDetail(name,button){
  if(!$('catalogOv').classList.contains('show')||!charOf(name))return;
  catalogCharacter=name;catalogReturn=button;catalogScroll=$('catalogOv').scrollTop||0;
  $('catalogOv').classList.remove('show');$('catalogDetailOv').classList.add('show');$('catalogDetailOv').scrollTop=0;
  renderCatalogDetail();$('catalogDetailTitle').focus?.();
}
function closeCatalogDetail(){
  if(!$('catalogDetailOv').classList.contains('show'))return;
  $('catalogDetailOv').classList.remove('show');$('catalogInfo').replaceChildren();
  $('catalogOv').classList.add('show');$('catalogOv').scrollTop=catalogScroll;
  catalogReturn?.focus?.({preventScroll:true});
}
$('catalogDetailBack').onclick=closeCatalogDetail;
function renderCatalogDetail(){
  const box=$('catalogInfo'),c=charOf(catalogCharacter);
  box.replaceChildren();
  for(const b of $('catalogList').children){
    const on=b.dataset.id===catalogCharacter;b.className='chip catalog-pick'+(on?' sel':'');
    b.setAttribute('aria-pressed',String(on));
  }
  if(!c)return;
  $('catalogDetailTitle').textContent=displayName(c);
  renderStudentDetail(box,c);
}
// 図鑑だけはミニキャラの立ち絵を使う（それ以外は従来どおり）
// 図鑑の詳細の絵（ふぶきは全身イラスト）
const CATALOG_MINI_ART={braid:'assets/images/catalog-detail/braid.webp'};
function catalogPortrait(c){const img=document.createElement('img');img.alt='';img.decoding='async';img.src=CATALOG_MINI_ART[c.skin]??gachaArt(c);return img;}
function renderStudentDetail(box,c){
  box.replaceChildren();
  const row=document.createElement('div'),copy=document.createElement('div'),img=catalogPortrait(c);
  row.className='catalog-detail';copy.className='catalog-copy';
  const title=document.createElement('h3');title.textContent=fullDisplayName(c);copy.append(title);
  const rank=limitLevels[c.name]||0,promoted=c.name===promotedStarter,w=weaponOf(c),lv=studentLevelOf(studentLevels[c.name]);
  const lines=[
    [catalogRarity(c),elementLabel(c)+'属性',w.name,owned.includes(c.name)?'Lv.'+lv+'・'+rank+'凸':'未所持（Lv.1基準）'].join(' ｜ '),
    '最大HP '+limitHP(c,rank,promoted,lv)+' ｜ 基本攻撃 '+shownAttack(c,rank,promoted,lv)+' ｜ 移動速度 '+Math.round(MOVE_SPEED*(c.passive.stat==='speed'?c.passive.mul:1)),
    'スキル：'+c.active.name+'（'+c.active.desc+'）','固有カード：'+passiveText(c),
    c.limited?'入手：限定ガチャ':c.name===BLADE_STUDENT?'入手：1-1クリア、ガチャ':'入手：ガチャ'
  ];
  for(const s of lines){const p=document.createElement('p');p.className='note';p.textContent=s;copy.appendChild(p);}
  const art=document.createElement('div'),aura=document.createElement('div');
  const scene=document.createElement('div'),rig=document.createElement('div');
  scene.className='ssr-scene';rig.className='ssr-rig';
  scene.setAttribute('aria-hidden','true');rig.setAttribute('aria-hidden','true');
  img.className='catalog-static-art';
  art.className='catalog-art';art.dataset.rarity=catalogRarity(c);art.dataset.element=c.element??'';
  aura.className='rarity-aura';aura.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++)aura.appendChild(document.createElement('i'));
  art.append(aura,img,scene,rig);row.append(art,copy);box.appendChild(row);
  setSsrPresentation(art,scene,rig,c);
}
$('catalogFilter').onchange=renderCatalog;
$('catalogTabChar').onclick=()=>{catalogTab='chars';renderCatalog();};
$('catalogTabMon').onclick=()=>{catalogTab='monsters';renderCatalog();};

const GACHA_POOLS=Object.fromEntries(['SSR','SR','R'].map(rar=>[rar,CHARS.filter(c=>c.rar===rar&&!c.limited)]));
const LIMITED_BANNERS=[
  {id:'scarlet-escort',character:'橘つばさ',title:'紅の護衛',rate:2.5,srPickupShare:.75,
   srPickup:[{name:'栗原こむぎ',role:'遮蔽物を修復'},{name:'春野まひる',role:'味方のHPを回復'}],
   from:Date.parse('2026-12-10T00:00:00+09:00'),until:Date.parse('2026-12-25T00:00:00+09:00')},
  {id:'frost-study',character:'雪城ふぶき',title:'氷結の授業',rate:2.5,srPickupShare:.75,
   srPickup:[{name:'紺野アオイ',role:'狙った敵を強く狙い撃つ'},{name:'藤宮ゆかり',role:'狙った地点に花霞のダメージ'}],
   from:Date.parse('2026-12-11T00:00:00+09:00'),until:Date.parse('2027-01-09T00:00:00+09:00')}
];
const JST_DATE=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'});
let recruit=null;
// 同時に開催中の限定は複数ありうる。切り替えで選んだ限定を引く（選ばれていなければ先頭）。
let limitedChoiceId=null;
function activeBanners(now=Date.now()){return LIMITED_BANNERS.filter(b=>now>=b.from&&now<b.until);}
function activeBanner(now=Date.now()){const list=activeBanners(now);return list.find(b=>b.id===limitedChoiceId)||list[0]||null;}
function shownBanner(now=Date.now()){
  return activeBanner(now)||LIMITED_BANNERS.find(b=>b.from>now)||LIMITED_BANNERS.at(-1);
}
function featuredSRPool(banner){
  return (banner?.srPickup??[]).map(x=>charOf(x.name)).filter(c=>c?.rar==='SR'&&!c.limited);
}
function renderLimitedSR(banner){
  const panel=$('limitedSR'),list=$('limitedSRList'),featured=featuredSRPool(banner);
  panel.hidden=!featured.length;
  if(panel.dataset.banner===banner.id)return;
  panel.dataset.banner=banner.id;
  list.replaceChildren();
  const totalPct=banner.srPickupShare*100;
  for(const c of featured){
    const item=document.createElement('li'),info=document.createElement('div'),name=document.createElement('strong'),role=document.createElement('small');
    const img=skinThumb(c.skin);img.alt='';
    name.textContent=fullDisplayName(c);
    role.textContent=banner.srPickup.find(x=>x.name===c.name).role;
    info.append(name,role);item.append(img,info);list.appendChild(item);
  }
  $('limitedSROdds').textContent=featured.length?`SRを引いたとき合計${totalPct}％（通常抽選では各${GACHA_SR_PERCENT*banner.srPickupShare/featured.length}％）`:'';
}
function renderLimited(now=Date.now()){
  const open=activeBanner(now),shown=shownBanner(now),c=charOf(shown.character);
  const switcher=$('limitedSwitch'),list=activeBanners(now);
  switcher.hidden=list.length<2;
  switcher.replaceChildren(...(list.length>1?list.map(b=>{const btn=document.createElement('button');btn.className='chip';btn.type='button';btn.textContent=b.title;btn.setAttribute('aria-pressed',String(b===open));btn.onclick=()=>{limitedChoiceId=b.id;renderLimited();};return btn;}):[]));
  const img=$('limitedArt');if(img.dataset.skin!==c.skin){img.src=LIMITED_BANNER_ART[c.skin]??(c.skin==='braid'?gachaArt(c):SCHOOL_SKINS[c.skin].src);img.alt=displayName(c);img.dataset.skin=c.skin;}
  $('limitedTitle').textContent=`${shown.title}｜SSR ${displayName(c)}`;
  $('limitedWindow').textContent=`${JST_DATE.format(shown.from)}〜${JST_DATE.format(shown.until-1)} 23:59（日本時間）`+
    (open?'':now<shown.from?'｜開催前':'｜終了');
  $('limitedSkill').textContent=`${elementLabel(c)}属性｜${weaponOf(c).name}｜${c.active.name}：${c.active.desc}｜限定補正：最大HP・基本攻撃＋${Math.round((LIMITED_STAT_BONUS-1)*100)}％`;
  renderLimitedSR(shown);
  const guaranteed=pityCounts(shown).featuredNext;
  const featuredRate=guaranteed?GACHA_SSR_PERCENT:shown.rate;
  $('limitedOdds').textContent=`通常抽選：SSR ${GACHA_SSR_PERCENT}％（限定 ${featuredRate}％・恒常SSR ${GACHA_SSR_PERCENT-featuredRate}％）／SR ${GACHA_SR_PERCENT}％／R ${100-GACHA_SSR_PERCENT-GACHA_SR_PERCENT}％`;
  $('pullLimitedBtn').disabled=!!recruit||previewEnded()||!open||!pullPayment(true,1);
  $('pullLimitedTenBtn').disabled=!!recruit||previewEnded()||!open||!pullPayment(true,10);
  $('limitedPity').textContent=gachaPityText(shown)+' ｜ '+
    (guaranteed?'次のSSR：ピックアップ100％':'SSR獲得時：ピックアップ50％')+
    (open?'':'（次回へ引き継ぎ）');
}
$('gachaOdds').textContent=`排出率：SSR ${GACHA_SSR_PERCENT}％／SR ${GACHA_SR_PERCENT}％／R ${100-GACHA_SSR_PERCENT-GACHA_SR_PERCENT}％`;
function rollGacha(tierRoll=Math.random(),charRoll=Math.random(),banner=null){
  if(banner&&tierRoll<banner.rate/100)return charOf(banner.character);
  const rar=tierRoll<GACHA_SSR_PERCENT/100?'SSR':tierRoll<(GACHA_SSR_PERCENT+GACHA_SR_PERCENT)/100?'SR':'R';
  const pool=GACHA_POOLS[rar];
  if(rar==='SR'&&banner){
    const featured=featuredSRPool(banner);
    const other=pool.filter(c=>!featured.includes(c));
    const share=banner.srPickupShare;
    if(featured.length&&other.length&&share>0&&share<1){
      const high=charRoll<share;
      const group=high?featured:other;
      const index=high?charRoll/share:(charRoll-share)/(1-share);
      return group[Math.min(group.length-1,Math.floor(index*group.length))];
    }
  }
  return pool[Math.floor(charRoll*pool.length)]||null;
}
// 天井は限定ガチャどうしで共有する（限定の中身が変わっても同じ天井を使う）
const pityKey=banner=>banner?'limited':'permanent';
function pityCounts(banner){
  return gachaPity[pityKey(banner)]??{srMisses:0,ssrMisses:0,featuredNext:false};
}
function gachaPityText(banner){
  const counts=pityCounts(banner);
  return `SR以上まで最大 ${GACHA_SR_CAP-counts.srMisses}回 ｜ SSRまで最大 ${GACHA_SSR_CAP-counts.ssrMisses}回`;
}
const atSSRPity=counts=>counts.ssrMisses>=GACHA_SSR_CAP-1;
function rollWithPity(tierRoll,charRoll,banner,counts){
  if(atSSRPity(counts)){
    if(banner&&(counts.featuredNext||tierRoll<.5))return charOf(banner.character);
    return rollGacha(0,charRoll,null);
  }
  if(counts.srMisses>=GACHA_SR_CAP-1&&tierRoll>=(GACHA_SSR_PERCENT+GACHA_SR_PERCENT)/100)
    tierRoll=GACHA_SSR_PERCENT/100;
  const c=rollGacha(tierRoll,charRoll,banner);
  return banner&&counts.featuredNext&&c?.rar==='SSR'?charOf(banner.character):c;
}
// tierRoll と charRoll の境界で区切り、実際の抽選関数へ同じ条件を渡す。
function gachaDistribution(banner,counts=null){
  const rates=new Map();
  const intersect=x=>Number.isFinite(x)&&x>=0&&x<=1;
  const sorted=xs=>[...new Set(xs.filter(intersect))].sort((a,b)=>a-b);
  const tiers=sorted([0,banner?.rate/100,GACHA_SSR_PERCENT/100,(GACHA_SSR_PERCENT+GACHA_SR_PERCENT)/100,.5,1]);
  const chars=[0,1];
  const subdivide=(start,span,count)=>{for(let i=0;i<=count&&count>0;i++)chars.push(start+span*i/count);};
  for(const pool of Object.values(GACHA_POOLS))subdivide(0,1,pool.length);
  const picked=featuredSRPool(banner),other=GACHA_POOLS.SR.filter(c=>!picked.includes(c));
  const share=banner?.srPickupShare;
  if(picked.length&&other.length&&share>0&&share<1){
    subdivide(0,share,picked.length);subdivide(share,1-share,other.length);
  }
  const splits=sorted(chars);
  for(let i=1;i<tiers.length;i++)for(let j=1;j<splits.length;j++){
    const t=(tiers[i]+tiers[i-1])/2,u=(splits[j]+splits[j-1])/2;
    const c=counts?rollWithPity(t,u,banner,counts):rollGacha(t,u,banner);
    if(c)rates.set(c.name,(rates.get(c.name)||0)+100*(tiers[i]-tiers[i-1])*(splits[j]-splits[j-1]));
  }
  return rates;
}
const oddsFormat=new Intl.NumberFormat('ja-JP',{maximumFractionDigits:4});
let oddsLimitedMode=false,oddsOrigin=null;
function renderOdds(now=Date.now()){
  const active=activeBanner(now),banner=oddsLimitedMode?shownBanner(now):null,available=!banner||active===banner,canShowNext=available&&!previewEnded();
  document.getElementById('oddsOv').dataset.active=active?.id??'';
  $('oddsPermanent').setAttribute('aria-pressed',String(!oddsLimitedMode));
  $('oddsLimited').setAttribute('aria-pressed',String(oddsLimitedMode));
  $('oddsPermanent').className='chip'+(!oddsLimitedMode?' sel':'');
  $('oddsLimited').className='chip'+(oddsLimitedMode?' sel':'');
  $('oddsBanner').textContent=banner?banner.title+(available?'':now<banner.from?'（開催前）':'（終了）'):'常設ガチャ';
  $('oddsNote').textContent='1回あたり。基本は天井・確定を含まない割合です。'+
    (canShowNext?'次の1回には現在の天井とピックアップ確定を反映します。10連は1回ごとに状態が変わります。':'現在引けないため、次の1回は表示しません。')+
    ' 表示は小数第4位までです。';
  const base=gachaDistribution(banner),next=canShowNext?gachaDistribution(banner,pityCounts(banner)):null;
  const list=$('oddsRows');list.replaceChildren();
  const cands=CHARS.filter(c=>base.has(c.name)).sort((a,b)=>b.rar.length-a.rar.length||(banner?.character===a.name?-1:banner?.character===b.name?1:0));
  const pct=n=>oddsFormat.format(n||0)+'％';
  for(const c of cands){
    const row=document.createElement('tr'),head=document.createElement('th'),line=document.createElement('span');
    const label=document.createElement('span'),meta=document.createElement('small'),norm=document.createElement('td'),current=document.createElement('td');
    head.setAttribute('scope','row');line.className='odds-row-label';
    const img=skinThumb(c.skin);img.alt='';img.loading='lazy';
    label.textContent=displayName(c);
    meta.textContent=c.rar+(banner?.character===c.name||featuredSRPool(banner).includes(c)?'・PU':'');
    label.appendChild(meta);line.append(img,label);head.appendChild(line);
    norm.textContent=pct(base.get(c.name));current.textContent=next?pct(next.get(c.name)):'—';
    row.append(head,norm,current);list.appendChild(row);
  }
}
function openOdds(limited){
  if(recruit||!$('gachaOv').classList.contains('show'))return;
  oddsLimitedMode=limited;oddsOrigin=$(limited?'limitedRatesBtn':'permanentRatesBtn');
  $('gachaOv').classList.remove('show');$('oddsOv').classList.add('show');$('oddsOv').scrollTop=0;
  renderOdds();$('oddsTitle').focus?.();
}
$('permanentRatesBtn').onclick=()=>openOdds(false);
$('limitedRatesBtn').onclick=()=>openOdds(true);
$('oddsPermanent').onclick=()=>{oddsLimitedMode=false;renderOdds();};
$('oddsLimited').onclick=()=>{oddsLimitedMode=true;renderOdds();};
$('oddsBack').onclick=()=>{
  $('oddsOv').classList.remove('show');$('gachaOv').classList.add('show');
  renderMenu();oddsOrigin?.focus?.();
};
// チケットがあればチケットで引き、足りなければコインで引く。
function pullPayment(limited,count){
  if((limited?limitedTickets:normalTickets)>=count)return 'ticket';
  if(coins>=count*GACHA_COST)return 'coins';
  return null;
}
function pull(limited=false,count=1){
  if(previewEnded()){renderMenu();return;}
  const payment=pullPayment(limited,count);
  if(recruit||![1,10].includes(count)||!payment)return;
  const banner=limited?activeBanner():null;
  if(limited&&!banner){renderLimited();return;}
  const results=[],counts={...pityCounts(banner)};
  for(let i=0;i<count;i++){
    const limitedPity=!!banner&&atSSRPity(counts);
    const c=rollWithPity(Math.random(),Math.random(),banner,counts);
    if(!c)return;
    // 天井・通常抽選のどちらでも、限定枠のSSRだけが確定を付与・消化する。
    if(banner&&c.rar==='SSR')counts.featuredNext=c.name!==banner.character;
    counts.srMisses=c.rar==='R'?counts.srMisses+1:0;
    counts.ssrMisses=c.rar==='SSR'?0:counts.ssrMisses+1;
    const pickedUpSR=c.rar==='SR'&&banner?.srPickup?.some(x=>x.name===c.name);
    results.push({c,limitedPity,offBannerPity:limitedPity&&counts.featuredNext,pickedUpSR});
  }
  gachaPity[pityKey(banner)]=counts;
  if(payment==='ticket'){if(limited)limitedTickets-=count;else normalTickets-=count;}
  else coins-=count*GACHA_COST;
  let refundTotal=0;
  for(const entry of results){
    const c=entry.c;
    entry.isNew=!owned.includes(c.name);
    const pieces=limitPieces[c.name]||0;
    const enough=validLimit(limitLevels[c.name])+pieces>=LIMIT_MAX;
    // Rの重複は上限まで育っていてもコインを返さない（専用ピースになる）
    entry.refund=!entry.isNew&&enough&&c.rar!=='R'?(c.rar==='SSR'?500:100):0;
    if(entry.isNew)owned.push(c.name);
    else if(!entry.refund)limitPieces[c.name]=Math.min(LIMIT_PIECE_MAX,pieces+1);
    refundTotal+=entry.refund;
    entry.msg=entry.isNew?'新キャラ獲得！':entry.refund?'重複：'+entry.refund+'コイン返還':'重複：専用ピース＋1';
  }
  coins+=refundTotal;
  save();
  // 抽選とセーブは演出と分離する。演出のスキップ・再読み込みでは再抽選しない。
  const best=results.find(x=>x.c.rar==='SSR')??results.find(x=>x.c.rar==='SR')??results[0];
  recruit={...best,results,refundTotal,limited,revealed:false,timer:null};
  renderMenu();openRecruit();
}
const GACHA_EXTRA_ART={"braid":"assets/images/gacha-extra-art/braid.webp","shizuku":"assets/images/gacha-extra-art/shizuku.webp","hinata":"assets/images/gacha-extra-art/hinata.webp","kanade":"assets/images/gacha-extra-art/kanade.webp","komugi":"assets/images/gacha-extra-art/komugi.webp","aoi":"assets/images/gacha-extra-art/aoi.webp","yukari":"assets/images/gacha-extra-art/yukari.webp","mahiru":"assets/images/gacha-extra-art/mahiru.webp","luna":"assets/images/gacha-extra-art/luna.webp"};
const SSR_REVEALS=new Set(['midori','iroha','yume','rei','tsubasa','koharu','braid']);
const SSR_NEW_ART={midori:'assets/ssr/midori.webp',tsubasa:'assets/ssr/tsubasa.webp',braid:'assets/ssr/braid.webp'};
// 限定ガチャ画面（バナー）だけで使うミニキャラ。結果画面の立ち絵には使わない。
const LIMITED_BANNER_ART={braid:'assets/ssr/braid-mini.webp'};
function gachaArt(c){return SSR_NEW_ART[c.skin]??SSR_RIGS[c.skin]?.full??MELEE_ART[c.skin]?.portrait??GACHA_EXTRA_ART[c.skin]??STORY_ART[c.skin]??SCHOOL_SKINS[c.skin].src;}
const SSR_SCENES={"midori":"assets/images/ssr-scenes/midori.webp","iroha":"assets/images/ssr-scenes/iroha.webp","yume":"assets/images/ssr-scenes/yume.webp","rei":"assets/images/ssr-scenes/rei.webp","tsubasa":"assets/images/ssr-scenes/tsubasa.webp","koharu":"assets/images/ssr-scenes/koharu.webp","braid":"assets/images/ssr-scenes/braid.webp"};
const SSR_RIGS={"midori":{"w":725,"h":590,"px":57.11,"py":27.41,"full":"assets/images/ssr-rigs/midori-full.webp","body":"assets/images/ssr-rigs/midori-body.webp","head":"assets/images/ssr-rigs/midori-head.webp","eyes":"assets/images/ssr-rigs/midori-eyes.webp","hair":"assets/images/ssr-rigs/midori-hair.webp","parts":{"hair":{"x":34.21,"y":33.39,"group":"body","kind":"hair","swing":4.8}}},"iroha":{"w":372,"h":590,"px":51.52,"py":24.32,"full":"assets/images/ssr-rigs/iroha-full.webp","body":"assets/images/ssr-rigs/iroha-body.webp","head":"assets/images/ssr-rigs/iroha-head.webp","eyes":"assets/images/ssr-rigs/iroha-eyes.webp","hair":"assets/images/ssr-rigs/iroha-hair.webp","parts":{"hair":{"x":34.14,"y":17.63,"group":"head","kind":"hair","swing":4.4}}},"yume":{"w":327,"h":590,"px":47.89,"py":23.1,"full":"assets/images/ssr-rigs/yume-full.webp","body":"assets/images/ssr-rigs/yume-body.webp","head":"assets/images/ssr-rigs/yume-head.webp","eyes":"assets/images/ssr-rigs/yume-eyes.webp","hair":"assets/images/ssr-rigs/yume-hair.webp","parts":{"hair":{"x":85.321,"y":21.864,"group":"body","kind":"float","swing":5}}},"rei":{"w":551,"h":590,"px":35.55,"py":21.83,"full":"assets/images/ssr-rigs/rei-full.webp","body":"assets/images/ssr-rigs/rei-body.webp","head":"assets/images/ssr-rigs/rei-head.webp","eyes":"assets/images/ssr-rigs/rei-eyes.webp","hair":"assets/images/ssr-rigs/rei-hair.webp","parts":{"hair":{"x":26.6425,"y":7.5424,"group":"head","kind":"cloth","swing":4.2,"behind":true}}},"tsubasa":{"w":361,"h":590,"px":40.04,"py":20.98,"full":"assets/images/ssr-rigs/tsubasa-full.webp","body":"assets/images/ssr-rigs/tsubasa-body.webp","head":"assets/images/ssr-rigs/tsubasa-head.webp","eyes":"assets/images/ssr-rigs/tsubasa-eyes.webp","hair":"assets/images/ssr-rigs/tsubasa-hair.webp","parts":{"hair":{"x":88.089,"y":14.068,"group":"body","kind":"prop","swing":4.1}}},"koharu":{"w":431,"h":590,"px":53.41,"py":20.94,"full":"assets/images/ssr-rigs/koharu-full.webp","body":"assets/images/ssr-rigs/koharu-body.webp","head":"assets/images/ssr-rigs/koharu-head.webp","eyes":"assets/images/ssr-rigs/koharu-eyes.webp","hair":"assets/images/ssr-rigs/koharu-hair.webp","extra":"assets/images/ssr-rigs/koharu-extra.webp","parts":{"hair":{"x":14.15,"y":39.15,"group":"body","kind":"cloth","swing":4.3},"extra":{"x":95.13,"y":2.37,"group":"body","kind":"float","swing":4.5}}}};
function setSsrPresentation(host,scene,rig,c){
  const skin=c?.rar==='SSR'&&SSR_SCENES[c.skin]?c.skin:'';
  if(host.dataset.sceneKey===skin)return;
  host.dataset.sceneKey=skin;host.dataset.rigReady='false';
  if(skin)host.dataset.scene=skin;else delete host.dataset.scene;
  scene.hidden=!skin;scene.replaceChildren();
  rig.hidden=true;rig.replaceChildren();
  if(!skin)return;
  const bg=document.createElement('img'),fx=document.createElement('div'),motifs=document.createElement('div');
  bg.className='ssr-scene-bg';bg.alt='';bg.decoding='async';bg.src=SSR_SCENES[skin];
  fx.className='ssr-scene-fx';fx.setAttribute('aria-hidden','true');
  for(let i=0;i<7;i++)fx.appendChild(document.createElement('i'));
  motifs.className='ssr-motif';motifs.setAttribute('aria-hidden','true');
  for(let i=0;i<4;i++)motifs.appendChild(document.createElement('i'));
  scene.append(bg,fx,motifs);
  const cfg=SSR_RIGS[skin];
  if(!cfg||SSR_NEW_ART[skin])return;
  const sources=['body','head',...['eyes','hair','extra'].filter(k=>cfg[k])];
  const svgNS='http://www.w3.org/2000/svg';
  const make=name=>document.createElementNS?document.createElementNS(svgNS,name):document.createElement(name);
  const svg=make('svg');
  svg.setAttribute('viewBox','0 0 '+cfg.w+' '+cfg.h);
  svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  svg.setAttribute('style','--pivot-x:'+cfg.px+'%;--pivot-y:'+cfg.py+'%;--extra-x:'+(cfg.ex??cfg.px)+'%;--extra-y:'+(cfg.ey??cfg.py)+'%');
  const loader=new Map();
  const reveal=()=>{
    if(host.dataset.sceneKey!==skin||!sources.every(k=>loader.get(k)?.complete&&loader.get(k).naturalWidth>0))return;
    if(host.dataset.rigReady==='true')return;
    const body=make('g'),head=make('g');
    body.setAttribute('class','fine-body-group');head.setAttribute('class','fine-head-group');
    const draw=(where,key)=>{
      const part=make('image'),p=cfg.parts?.[key];
      const kind=['hair','cloth','prop','float'].includes(p?.kind)?p.kind:(p?.group==='body'?'cloth':'hair');
      part.setAttribute('class','ssr-rig-'+key+(p?' ssr-rig-part-'+kind:''));
      part.setAttribute('href',cfg[key]);part.setAttribute('width',cfg.w);part.setAttribute('height',cfg.h);
      if(p){
        const swing=Number.isFinite(p.swing)?Math.max(.5,Math.min(8,p.swing)):kind==='float'?4:3.2;
        part.setAttribute('style','--part-px:'+p.x+'%;--part-py:'+p.y+'%;--part-swing:'+swing+'deg;--part-time:'+(key==='extra'?4.6:3.8)+'s;--part-delay:'+(key==='extra'?'.48s':'-.27s'));
      }
      where.appendChild(part);
    };
    const local=['hair','extra'].filter(k=>cfg[k]);
    for(const k of local)if(cfg.parts?.[k]?.group==='body'&&cfg.parts?.[k]?.behind)draw(body,k);
    draw(body,'body');
    for(const k of local)if(cfg.parts?.[k]?.group==='body'&&!cfg.parts?.[k]?.behind)draw(body,k);
    for(const k of local)if(cfg.parts?.[k]?.group!=='body'&&cfg.parts?.[k]?.behind)draw(head,k);
    draw(head,'head');
    for(const k of local)if(cfg.parts?.[k]?.group!=='body'&&!cfg.parts?.[k]?.behind)draw(head,k);
    if(cfg.eyes)draw(head,'eyes');
    svg.append(body,head);
    rig.replaceChildren(svg);rig.hidden=false;host.dataset.rigReady='true';
  };
  for(const k of sources){
    const im=new Image();loader.set(k,im);im.onload=reveal;im.src=cfg[k];
  }
  reveal();
}
function gachaPortrait(c){
  const img=document.createElement('img');
  img.alt='';img.decoding='async';img.src=gachaArt(c);
  return img;
}
function recruitCue(data){
  if(data.results.some(x=>x.c.limited))return 'pickup';
  return data.c.rar.toLowerCase();
}
const PICKUP_CAMEO_CHANCE=.25;
function recruitCameo(results,random=Math.random){
  const featured=results.find(({c})=>c.limited&&c.rar==='SSR')?.c;
  return featured&&random()<PICKUP_CAMEO_CHANCE ? SCHOOL_SKINS[featured.skin]?.src : null;
}
function clearRecruitCameo(){
  $('gachaFxDash').hidden=true;
  $('gachaFxMini').removeAttribute('src');
}
function advanceRecruit(data,step,ms,fn){
  data.timer=setTimeout(()=>{
    if(recruit===data&&!data.revealed&&$('gachaFxFrame').dataset.step===step)fn();
  },ms);
}
function verifyRecruit(data){
  const frame=$('gachaFxFrame');
  frame.dataset.step='verify';
  $('gachaFxScanning').textContent='入隊信号を照合中…';
  AUDIO.fx('recruitVerify');
  advanceRecruit(data,'verify',880,()=>lockRecruit(data));
}
function lockRecruit(data){
  const frame=$('gachaFxFrame'),cue=recruitCue(data);
  frame.dataset.step='lock';
  const batch=data.results.length===10;
  frame.dataset.rarity=batch?'SR':data.c.rar;frame.dataset.cue=batch?'sr':cue;
  $('gachaFxScanning').hidden=true;
  if(data.cameo)$('gachaFxDash').hidden=false;
  advanceRecruit(data,'lock',1650,revealRecruit);
}
const recruitReducedMotion=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
function openRecruit(){
  const data=recruit,frame=$('gachaFxFrame'),c=data.c;
  frame.dataset.step='scan';frame.dataset.rarity='R';frame.dataset.cue='';
  $('gachaFxScanning').textContent='候補生のデータを照合中';
  $('gachaFxHeading').textContent=(recruit.limited?'限定':'')+(recruit.results.length===10?'10連':'')+'入隊スキャン';
  $('gachaFxBatch').hidden=true;$('gachaFxBatchList').replaceChildren();
  $('gachaFxStudent').hidden=true;$('gachaFxStudentInfo').replaceChildren();
  $('gachaFxScanning').hidden=false;$('gachaFxReveal').hidden=true;
  $('gachaFxSkip').hidden=false;$('gachaFxDone').hidden=true;
  $('gachaFxBrowse').hidden=true;$('gachaFxCount').hidden=true;
  $('gachaFxQuote').hidden=true;$('gachaFxUnveil').hidden=true;
  $('gachaOv').inert=true;$('gachaFxOv').hidden=false;
  $('gachaFxArt').src=gachaArt(c);
  $('gachaFxArt').alt='';
  $('gachaFxSkip').focus?.();
  AUDIO.arm()?.then(()=>{if(recruit===data&&!data.revealed)AUDIO.fx('recruitScan');});
  clearRecruitCameo();
  if(recruitReducedMotion())revealRecruit();
  else {
    data.cameo=recruitCameo(data.results);
    if(data.cameo)$('gachaFxMini').src=data.cameo;
    advanceRecruit(data,'scan',1450,()=>verifyRecruit(data));
  }
}
function revealRecruit(skip=false){
  if(!recruit||recruit.revealed)return;
  clearTimeout(recruit.timer);recruit.revealed=true;clearRecruitCameo();
  const results=recruit.results;
  // 10連は引いた順のまま表示する（SSRを先に出さない）。
  recruit.revealOrder=[...results];
  recruit.resultIndex=0;recruit.showingList=false;
  const batch=recruit.results.length===10;
  $('gachaFxScanning').hidden=true;$('gachaFxSkip').hidden=true;
  $('gachaFxBrowse').hidden=!batch;$('gachaFxDone').hidden=batch;
  $('gachaFxCount').hidden=!batch;
  if(skip&&batch){recruit.resultIndex=-1;skipRecruitResults();return;}
  if(skip&&recruit.c.rar!=='SSR')showRecruitEntry(recruit.results[0]);
  else openRecruitCard();
  if(batch)return;
  const {c,msg}=recruit;
  const result=$('gachaRes'),detail=document.createElement('span'),badge=document.createElement('strong'),note=document.createElement('small');
  badge.className='rar-'+c.rar;badge.textContent=`[${c.rar}] ${fullDisplayName(c)}（${elementLabel(c)}属性／${weaponOf(c).name}）`;
  note.textContent=msg+(unitRarity(c,c.name===promotedStarter,limitLevels[c.name])!==c.rar?`（所持キャラは${unitRarity(c,c.name===promotedStarter,limitLevels[c.name])}昇格済み）`:'')+'｜技：'+c.active.name+'／固有カード：'+passiveText(c);detail.append(badge,document.createElement('br'),note);
  result.replaceChildren(gachaPortrait(c),detail);
}
const CARD_LIGHT_MS={r:540,sr:745};
function openRecruitCard(){
  const data=recruit,entry=data.revealOrder[data.resultIndex],frame=$('gachaFxFrame');
  if(entry.c.rar==='SSR'||recruitReducedMotion()){showRecruitEntry(entry);return;}
  const i=data.resultIndex,batch=data.results.length===10,tone=entry.c.rar.toLowerCase();
  data.opening=true;data.inQuote=false;
  frame.dataset.step='opening';frame.dataset.light=tone;frame.dataset.rarity='R';frame.dataset.cue='';
  $('gachaFxQuote').hidden=true;$('gachaFxUnveil').hidden=true;
  $('gachaFxReveal').hidden=true;$('gachaFxDone').hidden=true;
  $('gachaFxBrowse').hidden=false;$('gachaFxList').hidden=!batch;
  if(batch)$('gachaFxCount').textContent=`${i+1} / ${data.results.length}`;
  $('gachaFxNext').hidden=false;$('gachaFxNext').textContent='スキップ';
  $('gachaFxNext').focus?.({preventScroll:true});
  data.timer=setTimeout(()=>{
    if(recruit===data&&data.opening&&!data.showingList&&data.resultIndex===i)finishCardLight();
  },CARD_LIGHT_MS[tone]);
}
function finishCardLight(){
  if(!recruit?.opening)return;
  clearTimeout(recruit.timer);recruit.opening=false;
  showRecruitEntry(recruit.revealOrder[recruit.resultIndex]);
}
function playRecruitVideo(data,entry){
  const frame=$('gachaFxFrame'),video=$('gachaFxVideo'),skip=$('gachaFxSkip');
  let timeout=setTimeout(finish,3200);
  function finish(){
    if(data.videoFinish!==finish)return;
    data.videoFinish=null;
    clearTimeout(timeout);
    video.onended=video.onerror=video.onplaying=null;
    video.pause();video.hidden=true;
    video.removeAttribute('src');video.load();
    skip.hidden=true;
    if(recruit===data)showRecruitCard(entry);
  }
  data.videoFinish=finish;
  frame.dataset.step='video';
  frame.dataset.rarity='SSR';
  frame.dataset.cue=entry.c.limited?'pickup':'ssr';
  video.onended=video.onerror=finish;
  video.onplaying=()=>{
    clearTimeout(timeout);
    timeout=setTimeout(finish,8500);
  };
  video.volume=AUDIO.level.se;
  video.muted=AUDIO.level.se===0;
  video.hidden=false;
  skip.hidden=false;skip.focus?.({preventScroll:true});
  video.src='assets/ssr/'+entry.c.skin+'.mp4';
  video.play().catch(error=>{
    if(data.videoFinish!==finish)return;
    if(error.name!=='NotAllowedError'||video.muted){finish();return;}
    video.muted=true;
    video.play().catch(finish);
  });
}
const SSR_RECRUIT_LINES={
  yukari:'先生、ちょっと深呼吸。……よし。私がいるうちは、誰も置いていきませんから。',
  midori:'先生、壊れた壁は私に任せてください。帰ってこられる場所は、私が守ります。',
  iroha:'先生、合図は一度で十分です。私が道を開けます。',
  yume:'今までの私とは違いますよ、先生。今日は私が守る番です。',
  koharu:'先生、冷えませんか？ ふふ、私は平気です。雪が降る日は、足音がよく聞こえるんですよ。',
  rei:'騒がなくて大丈夫です、先生。次の一歩は、私が切り開きます。',
  tsubasa:'先生、先頭は私が歩きます。いちばん後ろの子が帰るまで、私たちの任務です。',
  braid:'先生、凍った道は私が先に歩いて確かめますね。転んでも、すぐ立ち上がれますから。'
};
function showRecruitEntry(entry){
  const {c}=entry,frame=$('gachaFxFrame'),batch=recruit.results.length===10;
  const quote=c.rar==='SSR'&&(SSR_RECRUIT_LINES[c.skin]??'先生、次の実習から私も連れていってください。');
  recruit.inQuote=!!quote;
  if(!quote){showRecruitCard(entry);return;}
  frame.dataset.rarity=c.rar;frame.dataset.cue=c.limited?'pickup':'ssr';
  frame.dataset.step='quote';
  $('gachaFxReveal').hidden=true;$('gachaFxDone').hidden=true;
  $('gachaFxBrowse').hidden=true;$('gachaFxNext').hidden=true;$('gachaFxList').hidden=true;
  if(batch)$('gachaFxCount').textContent=`${recruit.resultIndex+1} / ${recruit.results.length}`;
  $('gachaFxQuoteLine').textContent='「'+quote+'」';
  $('gachaFxQuote').hidden=false;$('gachaFxUnveil').hidden=false;
  $('gachaFxUnveil').setAttribute('aria-label',hasRecruitVideo(c)?'演出を再生':'結果を表示');
  $('gachaFxUnveil').focus?.({preventScroll:true});
}
function hasRecruitVideo(c){
  return SSR_REVEALS.has(c.skin)&&!recruitReducedMotion();
}
function unveilRecruitCard(skipVideo=false){
  if(!recruit?.inQuote)return;
  const entry=recruit.revealOrder[recruit.resultIndex];
  recruit.inQuote=false;
  $('gachaFxQuote').hidden=true;$('gachaFxBrowse').hidden=true;$('gachaFxUnveil').hidden=true;
  if(!skipVideo&&hasRecruitVideo(entry.c))playRecruitVideo(recruit,entry);
  else showRecruitCard(entry);
}
// Recruitment keeps the original animated firing pose; battle weapon rendering is unchanged.
function showRecruitMini(c){
  const mini=$('gachaResultMini'),idle=$('gachaResultIdle'),fire=$('gachaResultFire');
  mini.dataset.skin=c.skin;mini.dataset.element=c.element??'';mini.dataset.weapon=c.wpn;mini.dataset.ready='no';
  idle.src=SCHOOL_SKINS[c.skin].src;
  if(recruitReducedMotion())return;
  const sprite=loadSkin(c.skin);
  const paint=()=>{
    if(mini.dataset.skin!==c.skin)return;
    const p=fire.getContext('2d');if(!p)return;
    const pose=c.wpn==='BLADE'?null:poseFrame({skin:c.skin,c},'fire');
    if(pose){
      const {img,x,y,w,h}=pose;
      const scale=Math.min((fire.width-14)/w,(fire.height-10)/h),dw=w*scale,dh=h*scale;
      p.clearRect(0,0,fire.width,fire.height);
      p.drawImage(img,x,y,w,h,(fire.width-dw)*.54,fire.height-dh-3,dw,dh);
      mini.dataset.ready='yes';return;
    }
    if(!sprite?.complete||!sprite.naturalWidth)return;
    const w=sprite.naturalWidth,h=sprite.naturalHeight;
    const scale=Math.min((fire.width-33)/w,(fire.height-10)/h),dw=w*scale,dh=h*scale;
    p.clearRect(0,0,fire.width,fire.height);
    const sx=(fire.width-dw)*.37,sy=fire.height-dh-3;
    p.drawImage(sprite,sx,sy,dw,dh);
    p.save();p.translate(sx+dw*.66,sy+dh*.59);p.scale(1.52,1.52);p.rotate(-.42);
    paintWeapon(p,c.wpn,.07,c.rar);p.restore();
    if(c.wpn==='BLADE'){
      p.save();p.strokeStyle=shotColor(c.element,'#e9ffe0');p.lineWidth=5;p.lineCap='round';
      p.beginPath();p.arc(fire.width*.51,fire.height*.66,fire.width*.37,-1.31,.64);p.stroke();p.restore();
    }
    mini.dataset.ready='yes';
  };
  paint();
  if(mini.dataset.ready!=='yes')sprite?.addEventListener?.('load',paint,{once:true});
  if(c.wpn!=='BLADE'){
    const key=REDRAWN_POSES[c.skin]||c.skin==='tsubasa'?c.skin+'-fire':POSE_ROSTER.includes(c.skin)?'fire':'starter';
    const pending=POSE_CACHE[key];
    if(pending&&!pending.complete)pending.addEventListener?.('load',paint,{once:true});
  }
}
function showRecruitCard(entry){
  const {c,msg,pickedUpSR}=entry,frame=$('gachaFxFrame');
  const stage=$('recruitResultStage');stage.dataset.rarity=c.rar;stage.dataset.element=c.element??'';
  setSsrPresentation(stage,$('gachaSsrScene'),$('gachaSsrRig'),c);
  const batch=recruit.results.length===10;
  recruit.inQuote=false;$('gachaFxQuote').hidden=true;$('gachaFxUnveil').hidden=true;
  $('gachaFxBrowse').hidden=!batch;$('gachaFxDone').hidden=batch;$('gachaFxNext').hidden=!batch;
  frame.dataset.rarity=c.rar;frame.dataset.cue=c.limited?'pickup':c.rar.toLowerCase();
  frame.dataset.step='result';
  const art=$('gachaFxArt'),src=gachaArt(c);
  if(art.getAttribute('src')!==src)art.src=src;
  showRecruitMini(c);
  $('gachaFxStars').textContent='★'.repeat(c.rar==='SSR'?5:c.rar==='SR'?4:3);
  $('gachaFxRarity').textContent=c.rar+(c.limited?'　限定':pickedUpSR?'　ピックアップ':'');
  $('gachaFxName').textContent=fullDisplayName(c);
  $('gachaFxDetails').textContent=`${elementLabel(c)}属性｜${weaponOf(c).name}｜${c.active.name}`;
  $('gachaFxOutcome').textContent=msg;
  $('gachaFxReveal').hidden=false;
  if(batch){
    $('gachaFxCount').textContent=`${recruit.resultIndex+1} / ${recruit.results.length}`;
    const last=recruit.ssrOnly?nextSSR(recruit.resultIndex+1)===-1:recruit.resultIndex+1===recruit.results.length;
    $('gachaFxNext').textContent=last?'結果一覧へ':'次の結果';
    $('gachaFxList').hidden=last||!!recruit.ssrOnly;
    $('gachaFxNext').focus?.();
  }else $('gachaFxDone').focus?.();
  AUDIO.fx('recruit'+c.rar);
}
function nextSSR(start){
  return recruit.revealOrder.findIndex((entry,i)=>i>=start&&entry.c.rar==='SSR');
}
function skipRecruitResults(){
  if(!recruit?.revealed||recruit.videoFinish||recruit.showingList||recruit.inQuote||recruit.results.length!==10)return;
  clearTimeout(recruit.timer);
  recruit.opening=false;recruit.ssrOnly=true;
  const next=nextSSR(recruit.resultIndex+1);
  if(next===-1){showRecruitList();return;}
  recruit.resultIndex=next;openRecruitCard();
}
function nextRecruitResult(){
  if(recruit?.videoFinish)return;
  if(recruit?.opening){
    finishCardLight();
    return;
  }
  if(!recruit?.revealed||recruit.inQuote||recruit.showingList||recruit.results.length!==10)return;
  if(recruit.ssrOnly){skipRecruitResults();return;}
  const next=recruit.resultIndex+1;
  if(next===recruit.results.length){showRecruitList();return;}
  recruit.resultIndex=next;openRecruitCard();
}
function showRecruitList(){
  if(!recruit?.revealed||recruit.showingList||recruit.results.length!==10)return;
  clearTimeout(recruit.timer);recruit.opening=false;
  recruit.showingList=true;recruit.inQuote=false;
  $('gachaFxQuote').hidden=true;$('gachaFxUnveil').hidden=true;
  const frame=$('gachaFxFrame');
  frame.dataset.rarity=recruit.c.rar;frame.dataset.cue=recruitCue(recruit);
  const counts=['SSR','SR','R'].map(r=>r+' '+recruit.results.filter(x=>x.c.rar===r).length+'体').join(' ／ ');
  const summary=counts+(recruit.refundTotal?` ｜ ${recruit.refundTotal}コイン返還`:'');
  $('gachaFxBatchSummary').textContent=summary;
  for(const {c,isNew,refund,limitedPity,pickedUpSR} of recruit.results){
    const li=document.createElement('li'),button=document.createElement('button'),rarity=document.createElement('b'),name=document.createElement('strong'),note=document.createElement('small');
    li.className='gacha-batch-card';li.dataset.rarity=c.rar;
    rarity.textContent=c.rar+(c.limited?' 限定':pickedUpSR?' PU':'')+(limitedPity?' 天井':'');name.textContent=fullDisplayName(c);
    const img=gachaPortrait(c);
    note.textContent=isNew?'新規':refund?`${refund}コイン返還`:'ピース＋1';
    button.type='button';button.setAttribute('aria-label',name.textContent+'の詳細（'+rarity.textContent+'、'+note.textContent+'）');
    button.onclick=()=>openRecruitStudent(c,button);
    button.append(rarity,img,name,note);li.appendChild(button);$('gachaFxBatchList').appendChild(li);
  }
  $('gachaFxReveal').hidden=true;$('gachaFxBrowse').hidden=true;$('gachaFxCount').hidden=true;
  $('gachaFxBatch').hidden=false;$('gachaFxBatch').scrollTop=0;$('gachaFxDone').hidden=false;
  $('gachaRes').textContent='10連結果：'+summary;
  $('gachaFxDone').focus?.();
}
function openRecruitStudent(c,button){
  if(!recruit?.showingList||recruit.student)return;
  const list=$('gachaFxBatch'),panel=$('gachaFxStudent');
  recruit.student={button,scroll:list.scrollTop||0};
  renderStudentDetail($('gachaFxStudentInfo'),c);
  list.hidden=true;$('gachaFxDone').hidden=true;panel.hidden=false;panel.scrollTop=0;
  $('gachaFxStudentBack').focus?.({preventScroll:true});
}
function closeRecruitStudent(){
  if(!recruit?.student)return;
  const {button,scroll}=recruit.student;recruit.student=null;
  $('gachaFxStudent').hidden=true;$('gachaFxStudentInfo').replaceChildren();
  const list=$('gachaFxBatch');list.hidden=false;list.scrollTop=scroll;
  $('gachaFxDone').hidden=false;button.focus?.({preventScroll:true});
}
$('gachaFxStudentBack').onclick=closeRecruitStudent;
function closeRecruit(){
  if(!recruit?.revealed||recruit.student||recruit.videoFinish||recruit.opening||recruit.inQuote||(recruit.results.length===10&&!recruit.showingList))return;
  const batch=recruit.results.length===10;
  const btn=$(recruit.limited?(batch?'pullLimitedTenBtn':'pullLimitedBtn'):(batch?'pullTenBtn':'pullBtn'));
  recruit=null;$('gachaFxOv').hidden=true;$('gachaOv').inert=false;
  $('gachaFxFrame').dataset.step='';
  renderMenu();(btn.disabled?$('gachaBack'):btn).focus?.();
}
$('gachaFxSkip').onclick=()=>recruit?.videoFinish?recruit.videoFinish():revealRecruit(true);
$('gachaFxDone').onclick=closeRecruit;
$('gachaFxNext').onclick=nextRecruitResult;
$('gachaFxList').onclick=skipRecruitResults;
$('gachaFxUnveil').onclick=()=>unveilRecruitCard();
addEventListener('keydown',e=>{
  if(!recruit)return;
  if(e.key==='Escape'){
    e.preventDefault();
    if(recruit.student)closeRecruitStudent();
    else if(recruit.videoFinish)recruit.videoFinish();
    else if(!recruit.revealed)revealRecruit(true);
    else if(recruit.opening&&recruit.results.length===1)nextRecruitResult();
    else if(recruit.inQuote)unveilRecruitCard(true);
    else if(recruit.results.length===10&&!recruit.showingList)skipRecruitResults();
    else closeRecruit();
  }
  if(e.key==='Tab'){
    e.preventDefault();
    const targets=recruit.student?[$('gachaFxStudentBack')]:!recruit.revealed||recruit.videoFinish?[$('gachaFxSkip')]:recruit.showingList?
      [$('gachaFxBatch'),...Array.from($('gachaFxBatchList').children,li=>li.firstElementChild),$('gachaFxDone')]:
      ['gachaFxUnveil','gachaFxNext','gachaFxList','gachaFxDone'].map($).filter(el=>!el.hidden);
    if(!targets.length)return;
    const index=targets.indexOf(document.activeElement);
    targets[index<0?(e.shiftKey?targets.length-1:0):(index+(e.shiftKey?-1:1)+targets.length)%targets.length].focus?.();
  }
});

// ---- セーブコード（PCとスマホで進行を移す。サーバーは使わない）----
const SAVE_CODE_PREFIX='DDSAVE1:';
function encodeSaveCode(json){
  const bytes=new TextEncoder().encode(json);
  let bin='';for(const b of bytes)bin+=String.fromCharCode(b);
  return SAVE_CODE_PREFIX+btoa(bin);
}
function decodeSaveCode(code){
  const t=code.trim();
  if(!t.startsWith(SAVE_CODE_PREFIX))throw new Error('コードの形式が違います');
  const bin=atob(t.slice(SAVE_CODE_PREFIX.length));
  return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));
}
function saveCodeStatus(msg){$('saveCodeStatus').textContent=msg;}
$('saveCodeExport').onclick=()=>{
  save();
  const json=gameStorage.getItem('dd_save');
  if(!json){saveCodeStatus('書き出すセーブデータがありません');return;}
  const code=encodeSaveCode(json);
  $('saveCodeText').value=code;
  $('saveCodeText').select?.();
  navigator.clipboard?.writeText(code).then(()=>saveCodeStatus('コードを書き出し、コピーしました'),()=>saveCodeStatus('コードを書き出しました。手動でコピーしてください'));
  if(!navigator.clipboard)saveCodeStatus('コードを書き出しました。手動でコピーしてください');
};
$('saveCodeImport').onclick=()=>{
  let json;
  try{
    json=decodeSaveCode($('saveCodeText').value);
    const d=JSON.parse(json);
    if(!d||typeof d!=='object'||!Array.isArray(d.owned)||typeof d.coins!=='number')throw new Error('セーブデータの中身が正しくありません');
  }catch(e){saveCodeStatus('読み込めませんでした：'+e.message);return;}
  if(!confirm('いまの進行を、このコードの内容で上書きします。よろしいですか？'))return;
  saveLocked=true;
  gameStorage.setItem('dd_save',json);
  location.reload();
};


// メニューの所持コインの隣に、スタミナ（通常100・追加400）を分けて出す
function renderMenuStamina(){
  let box=$('menuStamina');
  if(!box){
    const wallet=document.querySelector('.campus-wallet');
    if(!wallet)return;
    box=document.createElement('div');box.id='menuStamina';box.className='campus-wallet';
    box.innerHTML='<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3 6 13h5l-1 8 7-10h-5l1-8Z"/></svg><span><small>スタミナ</small><span class="stamina-row"></span></span>';
    wallet.after(box);
  }
  const s=staminaStatus();
  const normal=document.createElement('b'),extra=document.createElement('b');
  normal.textContent=`通常 ${s.normal}/${STAMINA_MAX}`;
  extra.textContent=`余剰 ${s.extra}/${STAMINA_OVER_ADD}`;
  box.querySelector('.stamina-row').replaceChildren(normal,extra);
}
