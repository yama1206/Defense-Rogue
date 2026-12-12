// はじめての遊び方（チュートリアル）。初めて学園に入ったときに自動で開く。いつでもスキップできる。
// 状態は dd_tutorial に別で保存する（セーブ本体や協力プレイの同期には入れない）。
// 初期装備（ショボめの装備5部位）は、装備の説明の場面で1回だけ配り、先頭のキャラに付ける。
const TUTORIAL_KEY='dd_tutorial';
const TUTORIAL_STEPS=[
  {title:'ようこそ、迎撃学園へ',body:'敵の群れから学園を守る、迎撃士を育てる学園です。\nこの遊び方は、いつでも「スキップ」で閉じられます。あとから設定の「遊び方をもう一度見る」でも読めます。'},
  {title:'出撃と操作',body:'ホームから出撃キャラを選んで出撃します。\n操作は設定の「操作」で、下のスティックか、キャラをドラッグで動かすかを選べます。\n攻撃は自動で、近くの敵を狙って撃ちます。画面をタップすると、その場所を狙って撃てます。'},
  {title:'フェーズと宝箱',body:'1回の挑戦は3フェーズで、1フェーズは60秒です。\nフェーズが終わると宝箱が開き、持っている武器や強化がランダムに1段階上がります。'},
  {title:'レベルアップ',body:'敵を倒して経験値がたまるとレベルアップします。\n武器か強化を1枚選べます。武器は人数で持てる数が変わります（1人6・2人4・3人3・4人2）。強化は最大Lv3です。'},
  {title:'スキル',body:'キャラのスキルは、ボタンを押して使います。使ったあとは20秒の待ち時間があります。\nスキルAUTOにすると、条件がそろったときに自動で発動します。'},
  {title:'装備',body:'装備は5つの部位があり、部位ごとに効果が決まっています。\n校章（胸）＝最大HP、髪飾り（頭）＝攻撃力、腕時計（手首）＝連射、懐中時計（ポケット）＝移動速度、指輪（指）＝射程。\nここで初期装備を5部位ぶん受け取り、先頭のキャラに付けておきました。',gear:true},
  {title:'ホームの見方',body:'メインクエストで章を進めると、話と戦いが少しずつ広がります。\n育成クエストでは経験値や突破の素材を集められ、装備依頼にも挑めます。\nガチャは恒常と限定のチケットで引けます。'},
  {title:'準備はできました',body:'まずはメインクエストの第1章から始めてみましょう。\nわからなくなったら、設定の「遊び方をもう一度見る」から読み返せます。'}
];
let tutorialIndex=0;
let tutorialReplay=false;

function tutorialState(){
  try{return JSON.parse(gameStorage.getItem(TUTORIAL_KEY)||'null')||{};}catch{return {};}
}
function writeTutorialState(next){
  try{gameStorage.setItem(TUTORIAL_KEY,JSON.stringify(next));}catch{}
}

// 初期装備を5部位ぶん作り、先頭のキャラに付ける（1回だけ）
function grantStarterGear(){
  const s=tutorialState();
  if(s.gear)return false;
  const charId=party[0]||'レイン';
  for(const slot of GEAR_SLOTS){
    const g=makeGear(slot.key,0);
    if(g)equipGear(charId,g.id);
  }
  writeTutorialState({...s,gear:true});
  save();
  return true;
}

// 初めて入ったときだけ開く。既存のセーブがある人（この機能の前から遊んでいる人）は、開かずに済んだことにする。
function maybeStartTutorial(){
  const s=tutorialState();
  if(s.done)return;
  if(!s.started&&gameStorage.getItem('dd_save')){
    writeTutorialState({...s,done:true});
    return;
  }
  startTutorial(false);
}

function startTutorial(replay=true){
  tutorialReplay=replay;
  tutorialIndex=0;
  if(!replay)writeTutorialState({...tutorialState(),started:true});
  renderTutorialStep();
  $('tutorialOv').classList.add('show');
  $('tutorialTitle').focus?.({preventScroll:true});
}

function renderTutorialStep(){
  const step=TUTORIAL_STEPS[tutorialIndex],last=tutorialIndex===TUTORIAL_STEPS.length-1;
  if(step.gear&&!tutorialReplay)grantStarterGear();
  $('tutorialCount').textContent=`${tutorialIndex+1} / ${TUTORIAL_STEPS.length}`;
  $('tutorialTitle').textContent=step.title;
  $('tutorialBody').textContent=step.body;
  $('tutorialGearNote').hidden=!(step.gear&&!tutorialReplay);
  $('tutorialPrev').hidden=tutorialIndex===0;
  $('tutorialNext').textContent=last?'はじめる':'次へ';
  $('tutorialSkip').hidden=last;
}

function finishTutorial(){
  if(!tutorialReplay){
    // 途中で閉じても、初期装備は受け取れるようにしておく
    grantStarterGear();
    writeTutorialState({...tutorialState(),done:true,started:true});
  }
  $('tutorialOv').classList.remove('show');
  $('homeTitle')?.focus?.({preventScroll:true});
}

$('tutorialNext').onclick=()=>{
  if(tutorialIndex>=TUTORIAL_STEPS.length-1){finishTutorial();return;}
  tutorialIndex++;
  renderTutorialStep();
};
$('tutorialPrev').onclick=()=>{
  if(tutorialIndex===0)return;
  tutorialIndex--;
  renderTutorialStep();
};
$('tutorialSkip').onclick=finishTutorial;
$('tutorialReplay').onclick=()=>startTutorial(true);
