// はじめての遊び方（チュートリアル）。
// 初めて学園に入ると、短い説明のあと「はじめての迎撃」（練習戦・報酬なし）を実戦で体験する。
// 戦闘中は場面ごとに案内が1つずつ出る（tutorialHint）。装備の説明は、初めてボスを倒したあとに出る。
// 初期装備は配らない（装備は訓練施設の装備依頼で手に入る）。
// 状態は dd_tutorial に別で保存する（セーブ本体や協力プレイの同期には入れない）。
const TUTORIAL_KEY='dd_tutorial';

// 初回の説明（実戦へ進む前）
const TUTORIAL_INTRO=[
  {title:'ようこそ、迎撃学園へ',body:'敵の群れから学園を守る、迎撃士を育てる学園です。'},
  {title:'まずは1戦、実戦で',body:'このあと、練習の迎撃戦が始まります。戦いながら、画面の案内に沿って操作を覚えましょう。\n練習戦では報酬もスタミナも使いません。やられても、もう一度挑めます。'},
];
// 設定の「遊び方をもう一度見る」で読む説明
const TUTORIAL_REFERENCE=[
  {title:'出撃と操作',body:'ホームから出撃キャラを選んで出撃します。\n操作は設定の「操作」で、下のスティックか、キャラをドラッグで動かすかを選べます。\n攻撃は自動で、近くの敵を狙って撃ちます。画面をタップすると、その場所を狙って撃てます。'},
  {title:'フェーズと宝箱',body:'1回の挑戦は3フェーズで、1フェーズは60秒です。\nフェーズが終わると宝箱が開き、持っている武器や強化がランダムに1段階上がります。'},
  {title:'レベルアップ',body:'敵を倒して経験値がたまるとレベルアップします。\n武器か強化を1枚選べます。武器は人数で持てる数が変わります（1人6・2人4・3人3・4人2）。強化は最大Lv3です。'},
  {title:'スキル',body:'キャラのスキルは、ボタンを押して使います。使ったあとは20秒の待ち時間があります。\nスキルAUTOにすると、条件がそろったときに自動で発動します。'},
  {title:'装備',body:'装備は5つの部位があり、部位ごとに効果が決まっています。\n校章（胸）＝最大HP、髪飾り（頭）＝攻撃力、腕時計（手首）＝連射、靴（足元）＝移動速度、指輪（指）＝射程。\n装備は訓練施設の「装備依頼」で手に入ります。'},
  {title:'ホームの見方',body:'メインクエストで章を進めると、話と戦いが少しずつ広がります。\n育成クエストでは経験値や突破の素材を集められ、装備依頼にも挑めます。\nガチャは恒常と限定のチケットで引けます。'},
];
// 初めてボスを倒したあとに出る装備の説明
const TUTORIAL_GEAR=[
  {title:'装備のはなし',body:'ボスを倒しました。装備は、キャラに付けて強くできる道具です。\n5つの部位（校章・髪飾り・腕時計・靴・指輪）があり、それぞれ効果が決まっています。\n装備は訓練施設の「装備依頼」で手に入ります。依頼は章のボスを倒したあとに挑めるようになります。'},
];
// 戦闘中の案内（場面ごとに1回だけ出る）
const TUTORIAL_HINTS={
  start:'操作：下のスティックか、キャラをドラッグで動かします。攻撃は自動で、近くの敵を狙って撃ちます。画面をタップすると、その場所も狙えます。',
  kill:'敵を倒すと経験値がたまります。上の経験値バーが満たんになるとレベルアップします。',
  level:'レベルアップ！武器か強化を1枚選べます。武器は人数で持てる数が変わります（1人6・2人4・3人3・4人2）。',
  skill:'スキルは、ボタンを押して使います。使ったあとは20秒の待ち時間があります。スキルAUTOにすると自動で発動します。',
  chest:'フェーズが終わると宝箱が開き、武器や強化が1段階上がります。次のフェーズが最後の練習です。',
};

let tutorialSteps=[],tutorialIndex=0,tutorialLabel='次へ',tutorialOnFinish=null,tutorialOnSkip=null;
let tutorialHintTimer=null;

function tutorialState(){
  try{return JSON.parse(gameStorage.getItem(TUTORIAL_KEY)||'null')||{};}catch{return {};}
}
function writeTutorialState(next){
  try{gameStorage.setItem(TUTORIAL_KEY,JSON.stringify(next));}catch{}
}

// 初めて入ったときだけ説明を開く。既存のセーブがある人（この機能の前から遊んでいる人）は、開かずに済んだことにする。
function maybeStartTutorial(){
  const s=tutorialState();
  if(s.done)return;
  if(!s.started&&gameStorage.getItem('dd_save')){
    writeTutorialState({...s,done:true});
    return;
  }
  writeTutorialState({...s,started:true});
  openTutorial(TUTORIAL_INTRO,{
    label:'実戦を始める',
    onFinish:startTutorialBattle,
    onSkip:()=>writeTutorialState({...tutorialState(),done:true}),
  });
}

// 説明のページを開く（steps は {title,body} の配列）
function openTutorial(steps,{label='次へ',onFinish=null,onSkip=null}={}){
  tutorialSteps=steps;tutorialIndex=0;tutorialLabel=label;tutorialOnFinish=onFinish;tutorialOnSkip=onSkip;
  renderTutorialStep();
  $('tutorialOv').classList.add('show');
  $('tutorialTitle').focus?.({preventScroll:true});
}
function renderTutorialStep(){
  const step=tutorialSteps[tutorialIndex],last=tutorialIndex===tutorialSteps.length-1;
  $('tutorialCount').textContent=`${tutorialIndex+1} / ${tutorialSteps.length}`;
  $('tutorialTitle').textContent=step.title;
  $('tutorialBody').textContent=step.body;
  $('tutorialPrev').hidden=tutorialIndex===0;
  $('tutorialNext').textContent=last?tutorialLabel:'次へ';
  $('tutorialSkip').hidden=last||!tutorialOnSkip;
}
function closeTutorial(){
  $('tutorialOv').classList.remove('show');
  $('homeTitle')?.focus?.({preventScroll:true});
}

// 練習戦を始める（ホームから。報酬・スタミナなし）
function startTutorialBattle(){
  if(run||N.mode)return;
  reseed('tutorial-battle');
  const team=netParty(party);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,TUTORIAL_BATTLE);
  $('tutorialOv').classList.remove('show');
  $('menuOv').classList.remove('show');
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
  tutorialHint(run,'start');
}

// 練習戦の終わり。勝ったら完了、負けたらもう一度挑める。
function finishTutorialBattle(won){
  if(!run)return;
  run=null;
  fightUI(false);
  $('cardOv').classList.remove('show');
  $('overOv').classList.remove('show');
  hud.style.display='none';
  if(won){
    writeTutorialState({...tutorialState(),done:true,started:true});
    $('menuOv').classList.add('show');
    showTutorialHint('練習戦クリア！ホームのメインクエストから、第1章に挑めます。');
  }else{
    showTutorialHint('やられてしまいました…もう一度、練習に挑戦しましょう。');
    setTimeout(startTutorialBattle,1500);
  }
}

// 戦闘中の案内。練習戦の中で、場面ごとに1回だけ出す。
function tutorialHint(R,key){
  if(!R?.stage?.tutorial||!TUTORIAL_HINTS[key])return;
  R.tutorialShown??={};
  if(R.tutorialShown[key])return;
  R.tutorialShown[key]=true;
  showTutorialHint(TUTORIAL_HINTS[key]);
}
function showTutorialHint(text){
  let el=$('tutorialHint');
  if(!el){
    el=document.createElement('div');
    el.id='tutorialHint';
    el.setAttribute('role','status');
    el.style.cssText='position:fixed;left:50%;top:64px;transform:translateX(-50%);width:min(92vw,520px);z-index:60;'+
      'background:rgba(20,24,40,.92);color:#fff;border:2px solid #ffd76a;border-radius:12px;padding:10px 14px;'+
      'font-size:14px;line-height:1.6;pointer-events:none;box-shadow:0 6px 18px rgba(0,0,0,.35)';
    document.body.appendChild(el);
  }
  el.textContent=text;
  el.hidden=false;
  clearTimeout(tutorialHintTimer);
  tutorialHintTimer=setTimeout(()=>{el.hidden=true;},8000);
}

// 装備の説明：初めてボスを倒したら、次にホームへ戻ったときに1回だけ出す
function markTutorialBossDefeated(){
  const s=tutorialState();
  if(s.gearShown||s.bossDefeated)return;
  writeTutorialState({...s,bossDefeated:true});
}
function maybeShowGearTutorial(){
  if(run||N.mode)return;
  const s=tutorialState();
  if(!s.bossDefeated||s.gearShown)return;
  writeTutorialState({...s,gearShown:true});
  openTutorial(TUTORIAL_GEAR,{label:'とじる'});
}

$('tutorialNext').onclick=()=>{
  if(tutorialIndex>=tutorialSteps.length-1){
    closeTutorial();
    if(tutorialOnFinish)tutorialOnFinish();
    return;
  }
  tutorialIndex++;
  renderTutorialStep();
};
$('tutorialPrev').onclick=()=>{
  if(tutorialIndex===0)return;
  tutorialIndex--;
  renderTutorialStep();
};
$('tutorialSkip').onclick=()=>{
  closeTutorial();
  if(tutorialOnSkip)tutorialOnSkip();
};
$('tutorialReplay').onclick=()=>openTutorial(TUTORIAL_REFERENCE,{label:'とじる'});
// 戦闘結果の「戻る」のあと（画面が切り替わった後）に、装備の説明を出す
$('retryBtn').addEventListener('click',()=>setTimeout(maybeShowGearTutorial,0));
