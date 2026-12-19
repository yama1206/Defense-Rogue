// ---- 第1章：迎撃士科の現場実習 ----
// Wave budgets are exact: the final boss (if any) is separate from the regular count.
const WAVE_OFFSETS=[0,2,4,7,10,13,16,20,24,28];
const wavePlan=(start,step=1)=>WAVE_OFFSETS.slice(0,RUN_PHASES).map(n=>start+Math.round(n*step));
// 時間制：1分ごとにフェーズが進み、1回は3フェーズ（約3分）。
const PHASE_SECONDS=60,CAMPAIGN_PHASE_SECONDS=60,RUN_PHASES=3,CAMPAIGN_PHASES=3,ENEMY_DENSITY=13.5,UPGRADE_MAX_LEVEL=3,WEAPON_FIRST_CHANCE=0.6,HEAL_PICK=-1;
const FREE_WAVES=wavePlan(12);
const FREE_FIELD={pace:1.35,hp:1,fast:.25,tank:.15};
const waveTotal=waves=>waves.reduce((sum,n)=>sum+n,0);
const wavesFor=stage=>Array(phaseCountOf(stage)).fill(0);
// キャンペーンの章は3フェーズ、イベント・訓練・挑戦・自由出撃は従来どおり
// 探索・救出は制限時間の長さ分のフェーズ数にする（1フェーズ60秒）
const phaseCountOf=stage=>{
  if(stage?.tutorial)return 2;
  const m=stage&&missionObjective(stage);
  if(m&&m.limit)return Math.ceil(m.limit/60);
  return stage&&!stage.event&&!stage.training?CAMPAIGN_PHASES:RUN_PHASES;
};
// 1フェーズは全モード共通で1分（キャンペーンは3フェーズ、ほかも3フェーズ）
const phaseSecondsOf=stage=>phaseCountOf(stage)===CAMPAIGN_PHASES?CAMPAIGN_PHASE_SECONDS:PHASE_SECONDS;
// 特殊任務の目標（学園の中心からのずれ at:[x,y]、制限時間 limit は秒）。
// rescue＝生存者を1人以上救助して撤収（全員救出で追加の星）／explore＝目的地へ行く（時間内）／defend＝制限時間まで防ぐ（侵入は maxBreach まで）
// 探索・救出は実質無限の世界（battle.js の ROAM_SCALE）。目的地は中心から約2万5千px先（前の半分）。
// 救出の目的地は、さらに半分（約6300px先）。標準速度（170px/秒）でまっすぐ歩いて約37秒。制限時間は8分。
const MISSION_OBJECTIVES={
  '1-2':{kind:'explore',starLimit:180,at:[-9000,-9000],limit:480},
  '1-4':{kind:'rescue',rescueOffsets:[[0,0],[-240,200],[240,-200]],exitOffset:[0,420],at:[5100,-3825],limit:480},
  '2-2':{kind:'explore',starLimit:180,at:[-7650,10200],limit:480},
  '2-4':{kind:'defend',limit:150,maxBreach:6},
  '3-2':{kind:'explore',starLimit:180,at:[5000,11500],limit:480},
  '3-4':{kind:'rescue',rescueOffsets:[[0,0],[-240,200],[240,-200]],exitOffset:[0,420],at:[-5750,-2500],limit:480},
};
const missionObjective=stage=>stage&&!stage.event&&!stage.training?(MISSION_OBJECTIVES[stage.id]??null):null;
const waveBurst=phase=>phase>=9?4:phase>=7?3:phase>=4?2:1;
function waveInterval(stage,phase,players=1){
  return Math.max(.52,(stage.pace*.74+.20-(phase-1)*.029)/(1+.12*(players-1)));
}
const CAMPAIGN=[
  {id:'1-1',title:'初めての実戦',mission:'迎撃',place:'初めての実戦',facilities:[],waves:[8, 11],pace:1.30,hp:1.00,fast:0.15,tank:0.06,color:['#1f2a44', '#2b3a4f'],intro:'地上の敵だけ。迎撃砲と迎撃銃で操作を覚える。',clear:'最初の迎撃を終えた。',first:[40],repeat:[10]},
  {id:'1-2',title:'廃墟の住宅街',mission:'探索',place:'廃墟の住宅街',facilities:[],waves:[9, 12],pace:1.30,hp:1.05,fast:0.20,tank:0.08,color:['#23304a', '#2f3a3f'],intro:'敵は少なめ。ここで集めた資材で電撃銃を解放する。',clear:'資材を集めた。電撃銃が使えるようになる。',first:[45],repeat:[12]},
  {id:'1-3',title:'集まる脅威',mission:'迎撃',place:'集まる脅威',facilities:['electric'],waves:[10, 13],pace:1.32,hp:1.10,fast:0.25,tank:0.10,color:['#252a44', '#33394a'],intro:'電撃銃が使える。地上の敵が増える。',clear:'電撃銃で敵の足を止められた。',first:[50],repeat:[13]},
  {id:'1-4',title:'小さな生存者',mission:'救出',place:'小さな生存者',facilities:[],waves:[10, 13],pace:1.20,hp:1.15,fast:0.25,tank:0.12,color:['#2a3350', '#2f3a3f'],intro:'生存者を1人以上救助し、緑の撤収地点へ。3人全員の救出で追加の星。全滅・8分経過で失敗。',clear:'生存者を救出した。',first:[55],repeat:[14]},
  {id:'1-5',title:'明日への出発',mission:'大規模迎撃',place:'明日への出発',facilities:['electric'],waves:[11, 14, 16],pace:1.25,hp:1.25,fast:0.30,tank:0.15,color:['#2a2b44', '#3a2f44'],intro:'章の最初の大規模戦。電撃銃で大群を減速させる。',clear:'大群を退けた。第1章の終わり。',first:[60],repeat:[15]},
  {id:'2-1',title:'農村への道',mission:'迎撃',place:'農村への道',facilities:['electric'],waves:[11, 14],pace:1.20,hp:1.40,fast:0.20,tank:0.12,color:['#2f3a2a', '#3a3f2a'],intro:'地上の敵が中心。経路を確保する。',clear:'農村への道が開いた。',first:[65],repeat:[16]},
  {id:'2-2',title:'残された収穫',mission:'探索',place:'残された収穫',facilities:['electric'],waves:[10, 13],pace:1.25,hp:1.42,fast:0.25,tank:0.10,color:['#2d3d2c', '#3d3a2a'],intro:'敵は少なめ。ここで集めた資材でバリアを解放する。',clear:'収穫を持ち帰った。バリアが使えるようになる。',first:[70],repeat:[17]},
  {id:'2-3',title:'畑を荒らす獣',mission:'迎撃',place:'畑を荒らす獣',facilities:['electric', 'barrier'],waves:[11, 15],pace:1.22,hp:1.50,fast:0.30,tank:0.12,color:['#2a3a2e', '#3c3a2a'],intro:'飛行敵が初登場。迎撃銃の見せ場。',clear:'飛行する獣を撃ち落とした。',flyers:.15,first:[75],repeat:[18]},
  {id:'2-4',title:'収穫の日',mission:'防衛',place:'収穫の日',facilities:['electric', 'barrier'],waves:[12, 15, 17],pace:1.20,hp:1.55,fast:0.28,tank:0.15,color:['#33402c', '#3a3a2e'],intro:'バリアが使える。制限時間まで住民と農地を守る。',clear:'住民と農地を守り切った。',first:[80],repeat:[19]},
  {id:'2-5',title:'大地の咆哮',mission:'大規模迎撃',place:'大地の咆哮',facilities:['electric', 'barrier'],waves:[12, 16],pace:1.18,hp:1.65,fast:0.30,tank:0.22,color:['#2a3424', '#3a2d24'],intro:'大型の変異獣。迎撃砲で耐えて、電撃銃で減速。',clear:'大地の咆哮が止んだ。第2章の終わり。',first:[85],repeat:[20]},
  {id:'3-1',title:'鉄の街',mission:'迎撃',place:'鉄の街',facilities:['electric', 'barrier'],waves:[12, 16],pace:1.20,hp:1.80,fast:0.25,tank:0.14,color:['#2c2f38', '#3a3832'],intro:'地上の敵。進入経路を確保する。',clear:'進入経路を確保した。',first:[90],repeat:[21]},
  {id:'3-2',title:'部品調達',mission:'探索',place:'部品調達',facilities:['electric', 'barrier'],waves:[11, 14],pace:1.22,hp:1.82,fast:0.28,tank:0.14,color:['#2e3138', '#3c3a33'],intro:'敵は少なめ。機械部品を回収する。',clear:'機械部品を回収した。',first:[95],repeat:[22]},
  {id:'3-3',title:'硬殻の群れ',mission:'迎撃',place:'硬殻の群れ',facilities:['electric', 'barrier'],waves:[13, 16],pace:1.18,hp:1.95,fast:0.20,tank:0.30,color:['#2a2e36', '#3a3530'],intro:'硬い敵が中心。迎撃砲の出番で、電撃銃の減速が補助になる。',clear:'硬殻の群れを抑えた。',first:[100],repeat:[23]},
  {id:'3-4',title:'閉ざされた作業場',mission:'救出',place:'閉ざされた作業場',facilities:[],waves:[12, 15],pace:1.18,hp:2.00,fast:0.25,tank:0.15,color:['#2b2f38', '#3a3832'],intro:'生存者を1人以上救助し、緑の撤収地点へ。3人全員の救出で追加の星。全滅・8分経過で失敗。',clear:'作業場の人を救出した。',first:[105],repeat:[24]},
  {id:'3-5',title:'鋼鉄の脅威',mission:'大規模迎撃',place:'鋼鉄の脅威',facilities:['electric', 'barrier'],waves:[13, 16, 18],pace:1.15,hp:2.15,fast:0.30,tank:0.30,color:['#2a2c33', '#3f3026'],intro:'大型の硬殻変異生物。全設備を使う最終戦。',clear:'鋼鉄の脅威を退けた。',first:[120],repeat:[30]}
].map((stage,i)=>({...stage,dmg:i<5?1:i<10?1.2:1.4,waves:wavePlan(Math.round(stage.waves[0]*1.5)).slice(0,CAMPAIGN_PHASES)}));
const CAMPAIGN_CHAPTERS=[
  {id:'chapter-1',name:'第1章',title:'初めての実戦',caption:'教室の外で、最初の迎撃が始まります。',alt:'夕暮れの住宅街と学園の生徒たち',lastStage:'1-5',enemyElementRate:0,boss:'redHound'},
  {id:'chapter-2',name:'第2章',title:'農村への道',caption:'畑と水路の広がる村へ。収穫を守り抜きます。',alt:'農村と畑、水路',lastStage:'2-5',enemyElementRate:.08,boss:'canalCatfish',field:'wind'},
  {id:'chapter-3',name:'第3章',title:'鉄の街',caption:'錆びた工場の街。部品を集め、最後の戦いへ。',alt:'工業地帯の鉄骨と工場',lastStage:'3-5',enemyElementRate:.10,boss:'stormOwl'}
];
const CHAPTER_COVERS={"chapter-2":"assets/images/chapter-covers/chapter-2.webp","chapter-3":"assets/images/chapter-covers/chapter-3.webp"};
const DEFAULT_ENEMY_ELEMENT_RATE=.10;
const CAMPAIGN_BOSSES={
  redHound:{name:'赤棘の大型犬',art:'redHound',hp:260,radius:32,speed:70,damage:7,interval:2.6},
  rockTortoise:{name:'カメ',art:'rockTortoise',hp:250,radius:29,speed:65,damage:6,interval:2.8},
  canalCatfish:{name:'エイ',art:'canalCatfish',hp:280,radius:30,speed:60,damage:5,interval:3,element:'water',pattern:'lanes',warning:'水しぶきの予兆'},
  stormOwl:{name:'コウモリ',art:'stormOwl',hp:310,radius:30,speed:72,damage:5,interval:2.6,element:'wood',pattern:'feathers',warning:'羽根弾の予兆'}
};
const CHAPTER_CLEAR_COINS=1000,CHAPTER_CLEAR_XP=1000,CHAPTER_CLEAR_TICKETS=10,EVENT_CHAPTER_CLEAR_LIMITED_TICKETS=5;
const numJP=n=>n.toLocaleString('ja-JP');
const campaignStage=id=>CAMPAIGN.find(s=>s.id===id)||null;
// はじめての実戦（チュートリアル）。2フェーズ・報酬とスタミナなし。終わるとホームに戻る（js/ui/tutorial.js）。
const TUTORIAL_BATTLE={id:'tutorial-battle',tutorial:true,training:true,title:'はじめての迎撃',place:'学園の前',waves:wavePlan(4,.6),pace:.9,hp:.8,fast:0,tank:0,color:['#202e45','#26254a']};
const TRAINING_DRILL={id:'basic-drill',training:true,title:'基礎迎撃演習',place:'訓練施設',waves:wavePlan(9,.82),pace:1.18,hp:1.03,fast:.25,tank:.16,color:['#202e45','#26254a']};
// 経験値の書は出撃人数によらず各プレイヤーに固定数を付与する。
const DRILL_STAGES=[
  {...TRAINING_DRILL,tier:0,books:1,title:'経験値演習・初級'},
  ...[['中級',1.5,1.12,1.09,.20],['上級',2.5,1.25,1.00,.24],['超級',4,1.4,.92,.29],['極級',6,1.6,.84,.34]].map(([label,hp,dmg,pace,tank],i)=>({
    ...TRAINING_DRILL,id:'xp-drill-'+(i+1),tier:i+1,books:i+2,title:'経験値演習・'+label,
    hp:TRAINING_DRILL.hp*hp,dmg,pace,tank,fast:.25+i*.025
  }))
];
const drillStage=id=>DRILL_STAGES.find(s=>s.id===id);
const DRILL_LABELS=['初級','中級','上級','超級','極級'];
let drillSelected=0,drillUnlocked=0,drillTierStars=Object.create(null);
const validDrillUnlock=n=>Number.isInteger(n)?Math.max(0,Math.min(DRILL_STAGES.length-1,n)):0;
const selectedDrill=()=>DRILL_STAGES[Math.min(drillSelected,drillUnlocked)]??DRILL_STAGES[0];
const drillRecords=stage=>stage.tier===0?drillStars:(drillTierStars[stage.id]??={});
// レベル突破クエスト：属性ごとのボスを倒すと、その属性の突破素材が手に入る（訓練施設で演習として出撃）
const BREAK_BOSSES={
  fire:{name:'火晶の番人',art:'ember-beacon',hp:520,radius:34,speed:60,damage:18,interval:2.8,element:'fire',pattern:'crossfire',warning:'十字火の予兆'},
  water:{name:'水晶の番人',art:'canalCatfish',hp:560,radius:30,speed:60,damage:16,interval:3,element:'water',pattern:'lanes',warning:'水しぶきの予兆'},
  wood:{name:'木晶の番人',art:'stormOwl',hp:600,radius:30,speed:72,damage:16,interval:2.6,element:'wood',pattern:'feathers',warning:'羽根弾の予兆'}
};
const BREAK_LABELS={fire:'火',water:'水',wood:'木'};
const BREAK_QUESTS=Object.fromEntries(Object.keys(BREAK_BOSSES).map(el=>[el,{id:'break-'+el,training:true,breakthrough:true,element:el,title:BREAK_LABELS[el]+'属性の突破演習',place:'訓練施設',waves:wavePlan(9,.9),pace:1.2,hp:1.2,fast:.25,tank:.12,color:['#202e45','#26254a'],breakBoss:BREAK_BOSSES[el]}]));
// 属性ごとに独立した難易度解放と星3記録を保持する。
const BREAK_TIERS=Object.fromEntries(Object.entries(BREAK_QUESTS).map(([el,base])=>[el,DRILL_STAGES.map((d,i)=>{
  const hp=[1,1.5,2.5,4,6][i],dmg=d.dmg??1;
  return {...base,id:base.id+(i?'-'+i:''),tier:i,materials:i+1,title:BREAK_LABELS[el]+'属性の突破演習・'+DRILL_LABELS[i],
    hp:base.hp*hp,dmg,pace:base.pace*d.pace/DRILL_STAGES[0].pace,tank:base.tank+d.tank-DRILL_STAGES[0].tank,fast:d.fast,
    breakBoss:{...base.breakBoss,hp:Math.round(base.breakBoss.hp*hp),damage:base.breakBoss.damage*dmg}};
})]));
const breakStage=id=>Object.values(BREAK_TIERS).flat().find(s=>s.id===id);
const readBreakUnlock=raw=>Object.fromEntries(Object.keys(BREAK_TIERS).map(el=>[el,validDrillUnlock(raw?.[el])]));
let breakUnlocked=readBreakUnlock(null),breakSelected=readBreakUnlock(null),breakTierStars=Object.create(null);
const selectedBreak=el=>BREAK_TIERS[el]?.[Math.min(breakSelected[el],breakUnlocked[el])];
const breakRecord=(name,stage)=>stage.tier===0?breakStars[name]?.[stage.element]:breakTierStars[stage.id]?.[name];
const commonBreakTier=(stage,n)=>Math.min(breakUnlocked[stage.element],...[...n.peers.values()].map(p=>p.breakUnlocked?.[stage.element]??0));
const EVENT_NAME='灯りの帰り道';
const EVENT_GROWTH={cost:2,win:12,loss:4};
const EVENT_GUIDE='橘つばさ';
const EVENT_CHAPTERS=[
  {name:'第1章',title:'先頭の灯り',level:10,scene:'approach',enemy:'ember-shell',enemyName:'センザンコウ',field:null,
   hp:1.55,pace:1.32,fast:.21,tank:.15,bonus:250,
   boss:{name:'サソリ',art:'bell-shell',hp:410,radius:31,speed:59,damage:17,interval:3.2,element:null,pattern:'charge',warning:'直線衝撃の予兆'}},
  {name:'第2章',title:'灯りを預ける',level:20,scene:'lookout',enemy:'paper-kite',enemyName:'スズメバチ',field:'wind',
   hp:1.97,pace:1.23,fast:.36,tank:.14,bonus:350,
   boss:{name:'エリマキトカゲ',art:'folded-wyvern',hp:650,radius:34,speed:74,damage:22,interval:2.9,element:'wood',pattern:'paper',warning:'折り羽の予兆'}},
  {name:'第3章',title:'最後のひとりまで',level:30,scene:'approach',enemy:'ember-lantern',enemyName:'ヒトダマ',field:'wind',
   hp:2.44,pace:1.13,fast:.27,tank:.24,bonus:500,
   boss:{name:'サイクロプス',art:'ember-beacon',hp:900,radius:36,speed:58,damage:23,interval:2.5,element:'fire',pattern:'crossfire',warning:'十字火の予兆'}}
];
const EVENT_LEADS=[
  // Each row is one sortie: title, location, two waves, premise and dialogue.
  ['出発前の人数確認','学園の夕暮れ回廊',[8,10],'帰りの列が動き出すまで、回廊の入口を守る。',
    '橘さん、引率表には八人です。……でも靴音は九人分聞こえました。',
    '一人、傘を貸しに戻った子がいます。名前を呼ぶまで、ここから誰も出しません。',
    'そろいました。じゃあ出発――の前に、背の低い子を前へ。私の灯りが見えるほうがいいでしょう？'],
  ['歩幅をそろえて','石畳の坂道',[9,11],'速い敵を迎撃し、帰りの列を石畳の坂まで通す。',
    '橘さん、後ろの子が追いつこうとして、転びそうです。',
    'ごめん、私の歩幅になってた。走らなくていいよ。今度は私がそっちに合わせる。',
    '遅いって言われると思ってました、って……誰が言うもんですか。帰る時間はみんなのものです。'],
  ['転がる予備灯','西側の階段',[9,12],'重い敵が多い階段を守り、落ちた予備灯を拾う。',
    '予備灯の箱、階段の途中です。私が拾いに行きます！',
    '一緒に下りましょう。私が前を照らすから、しずくは足元だけ見て。',
    '箱の持ち手が外れてたんですね。……直すまで、底を持ちます。私、こういう箱はよく落とすので。'],
  ['合図は二度','渡り廊下の合流点',[10,12],'隣の班が合流するまで、渡り廊下の退路を確保する。',
    '向こうの班、こちらに気づいていません。声が風に流されます。',
    'ランタンを二度上げます。返事も二度。点滅が一度なら、まだ動かないで。',
    '返ってきましたね。声が届かないなら、届くものを決めておく。それだけです。'],
  ['鐘の下で','鐘楼前広場',[10,13],'重い殻のサソリを止め、退避の列を通す。',
    '鐘が勝手に鳴ってると思ったら……あの魔物の背中です！',
    '頭を下げたら正面が危ない。脇へ逃げる通路は、先に開けておきましょう。',
    '全員通過。……やっと息ができた。先生、平気な顔をするのにも、けっこう体力がいるんですね。'],
  ['風は上から','見張り台の下',[10,13],'風に乗る小型の敵を迎撃し、夜道の監視を引き継ぐ。',
    '下の通路ばかり見ていました。紙みたいな魔物が上から来ます。',
    'じゃあ、しずくは上を見て。私が下を押さえる。二人で同じ方を見てても仕方ないから。',
    '上の合図、助かりました。私が先頭でも、私が全部いちばんに気づくわけじゃないんですね。'],
  ['消えた火','風抜けの角',[10,14],'突風の中で火を点け直す間、合流地点を守る。',
    'ランタンが消えました。私、火打ち具を持ってます。',
    '私がやる、と言いかけた。……任せていい？ 火をかばうのは私がやるから。',
    'あったかい。……誰かに灯してもらうと、同じ火でも少し違って見えます。'],
  ['三つ目の窓','北側の回廊',[11,14],'迷った子が待つ窓の下へ、増援を通す。',
    '窓の明かりが三つに増えました。迷った子は右から三つ目だそうです。',
    'あの窓なら、外から回ったほうが早い。私はここを守る。迎えに行く道は、しずくが決めて。',
    '無事に見つけたんですね。私が行くより早かった。次も、最初から頼みます。'],
  ['後ろを任せる','夜の見張り路',[11,15],'先頭と最後尾が離れた区間で、速い敵の横入りを防ぐ。',
    '橘さん、後ろの見張りは私に。声が届く距離を保ちます。',
    'お願い。私が振り返りすぎたら、前を見てって声をかけて。……たぶんすぐ言うことになるけど。',
    '「前です」って、三回言われましたね。三回目は私も笑っちゃいました。'],
  ['折り翼の影','見張り台の屋上',[12,15],'エリマキトカゲが放つ広い羽根弾をかわし、見張り台を死守する。',
    '翼を開いたら広い範囲に来ます。私が予兆を知らせますね。',
    '「左」と言われたら全員で左。私も従います。今夜の見張り役は、しずくだから。',
    'よく見えてました。私は前を守っただけ。……それでちゃんと足りたの、うれしいな。'],
  ['二列を一列に','正門前の下り坂',[11,15],'二つの班が合流する坂で、隊列が整うまで持ちこたえる。',
    '先に着いた班が、最後尾の子を待ってくれています。',
    '私たちも急がせない。合流するなら先頭が止まればいいんです。最後尾に走らせなくても。',
    '列が一つになったね。旗を振る係も、待ってくれた子にお願いしよう。'],
  ['忘れもの一つ','旧灯具倉庫',[12,15],'避難用の灯具を持ち出すまで、倉庫前を守る。',
    'もう人はいません。棚に、お守りが一つだけ。',
    '明日取りに来られるよう、棚を覚えておこう。今は灯具だけ。帰ったら、誰のか私が聞きます。',
    '何でも今日取り戻せるとは限らない。でも、戻ってこられる道なら今夜のうちに守れます。'],
  ['門の内と外','学園正門の石段',[12,16],'門の外に残った班が戻るまで、石段の防衛線を保つ。',
    '私が門を守ります。橘さんは班を迎えに。',
    '私が迎えに行く間、この灯りはあなたに。持ってると目立ちますけど、私もあなたを見つけやすい。',
    '灯りが見えたとき、もう大丈夫だと思いました。……ああ、みんなもそう思ってたんだ。'],
  ['最後尾の灯り','学園の外回廊',[13,16],'最後尾まで屋根の下に入る間、回廊を守り切る。',
    '橘さん、今日は私が先頭を歩いてもいいですか。',
    'もちろん。じゃあ、私は最後尾。前の子が見えなくならないよう、時々ゆっくりになってね。',
    '後ろからだと、みんなの顔がよく見えますね。……あの子、帰り道でもう明日の話をしてます。'],
  ['灯りの帰り道','夕暮れ回廊・大階段',[13,17],'サイクロプスを退け、最後の班を学園へ迎え入れる。',
    '胸の炉が光りました。次は広い攻撃が来ます。みんな、私の声を待って！',
    '私が退路を押さえます。しずく、進む道を選んで。帰るまで、私はここにいるから。',
    '全員おかえり。……先生、これ、私にも言ってもらっていいですか？ 今日は私も、みんなに帰してもらったので。']
];
const EVENT_RADIO=[
  '回廊の内側へ。列にはまだ出発の合図を出しません。',
  '列を追い越さないで。いちばん遅い子に合わせます。',
  '手すりの側を空けて。箱は私たちで拾います。',
  '二度、明かりが返りました。合流する班をこちらへ。',
  '甲虫が止まったら足元を見て。光った帯から横へ！',
  '風上から影です。階段の上にも目を向けて。',
  '火は戻りました。角を曲がったところから順に進んで。',
  '窓の下の道は確保しました。迎えの班、どうぞ！',
  '後ろの合図、聞こえてます。先頭はこのまま進みます。',
  '翼が開きます。羽根の広がる方向を見て！',
  '先頭が止まります。後ろの班は、いつもの歩幅で。',
  '灯具を出したら扉はそのまま。すぐ閉めなくても大丈夫。',
  '門の明かりが見えました。迎えの列はここから一列で。',
  '最後尾、異常なし。前の列を屋根の下へ。',
  '炉が光ったら床を見て。明るくなった場所から離れて！'
];
const EVENT_STAGES=EVENT_LEADS.map(([title,place,waves,brief,opening,answer,ending],index)=>{
  const chapterIndex=Math.floor(index/5),chapter=EVENT_CHAPTERS[chapterIndex],last=index%5===4;
  const palette=[['#35263c','#392a26'],['#1a2643','#282039'],['#392434','#452727']][chapterIndex];
  return {id:'escort-'+(index+1),event:true,title,place,waves:wavePlan(Math.round(waves[0]*1.42)+chapterIndex*2,1+chapterIndex*.08),brief,chapterIndex,index,enemyArt:chapter.enemy,color:palette,
    hp:chapter.hp+(index%5)*.035,pace:chapter.pace-(index%5)*.04,fast:chapter.fast,tank:chapter.tank,
    field:chapter.field,boss:last?chapter.boss:null,reward:last?chapter.bonus:[60,75,90][chapterIndex],
    story:{intro:{cast:['shizuku','tsubasa'],lines:[['narrator',brief],['shizuku',opening],['tsubasa',answer]]},
      radio:[['tsubasa',EVENT_RADIO[index]]],outro:{cast:['shizuku','tsubasa'],lines:[['tsubasa',ending]]}}};
});
let eventCleared=0,eventSelected=0;
function eventBackdrop(stage){return 'assets/event/'+EVENT_CHAPTERS[stage.chapterIndex].scene+'.webp';}
// 期間限定クエストの終了日時：限定ガチャ「紅の護衛」と同じ（日本時間 12/25 0:00）。menu.js の LIMITED_BANNERS と合わせる
const EVENT_UNTIL=Date.parse('2026-12-25T00:00:00+09:00');
const eventEnded=(now=Date.now())=>now>=EVENT_UNTIL;
function renderEventSortie(){
  const {amount,nextIn}=staminaStatus();
  $('eventStamina').textContent=`${staminaLabel()}`+(nextIn?` · 次の回復まで約${Math.ceil(nextIn/60000)}分`:'');
  const short=amount<EVENT_GROWTH.cost;
  const ended=eventEnded();
  $('eventSortie').disabled=short||!netParty(party).length||ended;
  $('eventHost').disabled=$('eventSortie').disabled;
  $('eventSortie').textContent=ended?'開催期間は終了しました':short?'スタミナ不足':`出撃する · スタミナ ${EVENT_GROWTH.cost}`;
}
function renderEvent(){
  const stage=EVENT_STAGES[eventSelected],chapter=EVENT_CHAPTERS[stage.chapterIndex];
  $('eventHero').style.setProperty('--event-backdrop',`url("${eventBackdrop(stage)}")`);
  $('eventChapterTitle').textContent=chapter.title;
  $('eventProgress').textContent=`${Math.min(eventCleared,EVENT_STAGES.length)} / ${EVENT_STAGES.length} 作戦クリア`;
  $('eventChapters').replaceChildren(...EVENT_CHAPTERS.map((item,i)=>{
    const button=document.createElement('button'),name=document.createElement('strong'),label=document.createElement('small');
    button.type='button';button.className='chip';button.disabled=i*5>eventCleared;
    name.textContent=item.name;label.textContent=`推奨 Lv.${item.level}以上`;
    button.setAttribute('aria-pressed',String(i===stage.chapterIndex));button.append(name,label);
    button.onclick=()=>{eventSelected=Math.min(eventCleared,i*5+4);renderEvent();$('eventChapters').children[i]?.focus();};
    return button;
  }));
  $('eventMissions').replaceChildren(...EVENT_STAGES.slice(stage.chapterIndex*5,stage.chapterIndex*5+5).map(item=>{
    const button=document.createElement('button'),status=document.createElement('small');
    button.type='button';button.className='chip';button.disabled=item.index>eventCleared;
    button.textContent=`${item.chapterIndex+1}-${item.index%5+1}　${item.title}`;
    status.textContent=button.disabled?'未解放':item.index<eventCleared?'クリア済み':item.boss?'ボス戦':'出撃可';
    button.append(status);button.setAttribute('aria-pressed',String(item===stage));
    button.onclick=()=>{eventSelected=item.index;renderEvent();openEventBrief();};
    return button;
  }));
  $('eventMissionTitle').textContent=stage.title;
  $('eventEnemyArt').src=EVENT_ENEMY_ART[stage.boss?.art??stage.enemyArt];
  $('eventEnemyName').textContent=stage.boss?'ボス · '+stage.boss.name:'主な敵 · '+chapter.enemyName;
  $('eventMissionBrief').textContent=stage.brief;
  $('eventMissionInfo').textContent=`${stage.place}｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）｜通常敵 ${waveTotal(stage.waves)}体`+
    `\n推奨キャラLv.${chapter.level}以上｜クリア時 ${EVENT_GROWTH.win} XP / 人`+
    `\n初クリア報酬 ${stage.reward}コイン`+(stage.index%5===4?`＋限定チケット${EVENT_CHAPTER_CLEAR_LIMITED_TICKETS}枚（章の最終面）`:'')+(stage.index<eventCleared?'（受取済み）':'');
  $('eventReplayOutro').hidden=stage.index>=eventCleared;
  renderEventSortie();
}
function showEvent(resume=false){
  if(run||N.mode)return;
  if(!resume)eventSelected=Math.min(eventCleared,EVENT_STAGES.length-1);
  $('menuOv').classList.remove('show');$('eventOv').classList.add('show');$('eventOv').scrollTop=0;
  renderEvent();$('eventTitle').focus?.({preventScroll:true});
}
function startEvent(stage){
  const team=netParty(party);
  if(run||N.mode||eventEnded()||stage.index>eventCleared||!team.length||!spendSortieStamina(stage))return;
  reseed('event-'+stage.id);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('eventOv').classList.remove('show');$('campRetreat').textContent='撤退してイベントへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
function creditEvent(stage){
  if(stage.index!==eventCleared)return {event:true,coins:0};
  eventCleared++;coins+=stage.reward;
  const tickets=stage.index%5===4?EVENT_CHAPTER_CLEAR_LIMITED_TICKETS:0;
  limitedTickets+=tickets;save();
  return {event:true,coins:stage.reward,tickets};
}
function afterEvent(){
  if(run?.won&&run.stage.index<eventCleared)eventSelected=Math.min(run.stage.index+1,EVENT_STAGES.length-1);
  run=null;fightUI(false);$('cardOv').classList.remove('show');$('overOv').classList.remove('show');
  $('campRetreat').hidden=true;hud.style.display='none';showEvent(true);
}

const eventProgress=n=>Number.isSafeInteger(n)?Math.max(0,Math.min(EVENT_STAGES.length,n)):0;
const eventStage=id=>EVENT_STAGES.find(stage=>stage.id===id);
const coopStage=id=>drillStage(id)??breakStage(id)??campaignStage(id)??eventStage(id);
const coopStageIndex=stage=>stage.event?stage.index:campaignIndex(stage.id);
function creditStageWin(stage,rating=null){
  if(stage?.tutorial)return null;
  return stage?.breakthrough?creditBreak(stage,rating):stage?.event?creditEvent(stage):stage?.training?creditDrill(stage,rating):creditMission(stage,rating);
}
// ---- 突破クエストの星（キャラ×属性ごとに保存。演習の星とは別）----
let breakStars=Object.create(null);
function creditBreak(stage,rating){
  if(stage.tier<=breakUnlocked[stage.element])breakUnlocked[stage.element]=Math.max(breakUnlocked[stage.element],validDrillUnlock(stage.tier+1));
  const slot=run?.online?mySlot():0;
  const names=[...new Set((run?.allies??[]).filter(a=>a.owner===slot&&a.c?.name).map(a=>a.c.name))];
  let bestStars=0;
  for(const name of names){
    const prior=breakRecord(name,stage);
    if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds)){
      const record={stars:rating.stars,seconds:rating.seconds,down:rating.down,breaches:rating.breaches};
      if(stage.tier===0)breakStars[name]={...breakStars[name],[stage.element]:record};
      else (breakTierStars[stage.id]??=Object.create(null))[name]=record;
    }
    bestStars=Math.max(bestStars,breakRecord(name,stage)?.stars??0);
  }
  save();
  return {training:true,rating,bestStars,perfectCoins:0};
}
function readBreakStars(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const [name,byEl] of Object.entries(raw)){
    if(!charOf(name)||!byEl||typeof byEl!=='object')continue;
    for(const el of Object.keys(BREAK_QUESTS)){
      const r=byEl[el];
      const v=drillRating(r?.seconds,r?.down,r?.breaches);
      if(v&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)(out[name]??={})[el]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches};
    }
  }
  return out;
}
// ---- 訓練施設の星（キャラごとに保存）----
// 星3の条件はキャンペーンと同じ：クリア（★1）・戦闘不能0人（★＋1）・防衛線の突破0体（★＋1）。
let drillStars=Object.create(null);
function drillRating(seconds,down,breaches){
  if(!Number.isSafeInteger(seconds)||seconds<0||seconds>86400||!Number.isSafeInteger(down)||down<0||down>COOP_SLOTS*MAX_PARTY||
    !Number.isSafeInteger(breaches)||breaches<0)return null;
  const checks=[true,down===0,breaches===0];
  return {stars:checks.filter(Boolean).length,seconds,down,breaches,target:0,checks};
}
// 訓練の勝利で、出撃したキャラの星を更新する（良くなったときだけ保存）。
function creditDrill(stage,rating){
  const records=drillRecords(stage);
  if(stage.tier<=drillUnlocked)drillUnlocked=Math.max(drillUnlocked,validDrillUnlock(stage.tier+1));
  const slot=run?.online?mySlot():0;
  const names=[...new Set((run?.allies??[]).filter(a=>a.owner===slot&&a.c?.name).map(a=>a.c.name))];
  let bestStars=0;
  for(const name of names){
    const prior=records[name];
    if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds))
      records[name]={stars:rating.stars,seconds:rating.seconds,down:rating.down,breaches:rating.breaches};
    bestStars=Math.max(bestStars,records[name]?.stars??0);
  }
  save();
  return {training:true,rating,bestStars,perfectCoins:0};
}
function readDrillStars(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const [name,r] of Object.entries(raw)){
    if(!charOf(name))continue;
    const v=drillRating(r?.seconds,r?.down,r?.breaches);
    if(v&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)out[name]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches};
  }
  return out;
}
// 星3のキャラは、戦闘を省いて強化（経験値）だけ受け取れる。スタミナは通常どおり使う。
// 星3のキャラは、戦闘を省いて経験値の書を選んだ回数ぶん受け取れる（1回ごとにスタミナを使う）
// スキップに使うキャラ：持っているキャラのうち、演習で星3を取った最初の1人（どのキャラでもよい）
const drillSkipper=(stage=selectedDrill())=>owned.find(id=>drillRecords(stage)[id]?.stars===3)??null;
function skipDrill(name,count=1){
  const stage=selectedDrill();
  if(run||N.mode||drillRecords(stage)[name]?.stars!==3)return null;
  count=Math.max(1,Math.min(10,Math.floor(Number(count)||1)));
  let done=0;
  for(let i=0;i<count;i++){
    if(!spendSortieStamina(stage))break;
    done++;
  }
  if(!done)return null;
  const books=done*stage.books;
  expBooks=Math.min(9999,expBooks+books);
  save();
  return {books,done};
}
// 突破クエストで星3を取ったキャラは、戦闘を省いて勝利時と同じ報酬（結晶・経験値）を受け取れる。スタミナは通常どおり使う。
function skipBreak(name,element,count=1){
  const stage=selectedBreak(element);
  if(run||N.mode||!stage||!name||!owned.includes(name)||breakRecord(name,stage)?.stars!==3)return null;
  count=Math.max(1,Math.min(10,Math.floor(Number(count)||1)));
  let done=0;
  for(;done<count;done++)if(!spendSortieStamina(stage))break;
  if(!done)return null;
  const amount=Math.min(Math.max(0,9999-(breakMaterials[element]||0)),done*stage.materials);
  breakMaterials[element]=(breakMaterials[element]||0)+amount;
  const result=addStudentXP(name,DRILL_GROWTH.win*done);
  save();
  return {result,element,amount,done};
}
function showFacility(){
  if(run||N.mode)return;
  $('menuOv').classList.remove('show');$('netOv').classList.remove('show');$('facilityOv').classList.add('show');
  $('facilityOv').scrollTop=0;
  claimGearQuest();
  renderStudentTraining();$('facilityTitle').focus?.();
}
function afterFacility(){
  run=null;fightUI(false);$('campRetreat').hidden=true;$('cardOv').classList.remove('show');$('overOv').classList.remove('show');hud.style.display='none';
  showFacility();
}
function startFacility(){
  const team=netParty(party);
  const stage=selectedDrill();
  if(run||N.mode||!team.length||!spendSortieStamina(stage))return;
  reseed('training-'+stage.id);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('facilityOv').classList.remove('show');$('campRetreat').textContent='撤退して育成クエストへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
// 突破クエストを1人で出撃する（演習と同じ流れ）
function startBreakQuest(element){
  const stage=selectedBreak(element);
  const team=netParty(party);
  if(run||N.mode||!stage||!team.length||!spendSortieStamina(stage))return;
  reseed(stage.id);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('facilityOv').classList.remove('show');$('campRetreat').textContent='撤退して育成クエストへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
const campaignIndex=id=>CAMPAIGN.findIndex(s=>s.id===id);
function campaignChapter(stage){
  const index=campaignIndex(stage?.id);
  return index<0?undefined:CAMPAIGN_CHAPTERS.find(c=>campaignIndex(c.lastStage)>=index);
}
const chapterStart=i=>i===0?0:campaignIndex(CAMPAIGN_CHAPTERS[i-1].lastStage)+1;
function missionNumber(stage){
  const i=CAMPAIGN_CHAPTERS.indexOf(campaignChapter(stage));
  return (i+1)+'-'+(campaignIndex(stage.id)-chapterStart(i)+1);
}
function stageBoss(stage){
  if(stage?.event)return stage.boss;
  if(stage?.breakBoss)return stage.breakBoss;
  const chapter=campaignChapter(stage);
  return chapter?.lastStage===stage?.id&&chapter?.boss?CAMPAIGN_BOSSES[chapter.boss]:null;
}
function rollEnemyElement(stage,roll=rnd()){
  const rate=campaignChapter(stage)?.enemyElementRate??DEFAULT_ENEMY_ELEMENT_RATE;
  return roll<rate?ELEMENT_KEYS[Math.floor(roll/rate*ELEMENT_KEYS.length)]:null;
}
function campaignProgress(v){return Number.isSafeInteger(v)?Math.max(0,Math.min(CAMPAIGN.length,v)):0;}
function campaignAmount(v){return Number.isSafeInteger(v)&&v>0?Math.min(999999,v):0;}
const CAMPAIGN_SAVE_LAYOUT=3;
function readCampaignSave(raw){
  const isCurrent=raw?.layout===CAMPAIGN_SAVE_LAYOUT;
  const cleared=isCurrent?campaignProgress(raw?.cleared):0;
  const pending=isCurrent&&Array.isArray(raw?.pending)?raw.pending.filter(id=>campaignIndex(id)>=0&&campaignIndex(id)<cleared):[];
  return {layout:CAMPAIGN_SAVE_LAYOUT,cleared,pending,academyPoints:campaignAmount(raw?.academyPoints)};
}
let campaignSave=readCampaignSave(),teacherXP=0;
const missionCleared=(stage,index)=>index<campaignSave.cleared&&!campaignSave.pending.includes(stage.id);
let selectedMission=CAMPAIGN[0].id;
let teacherName='先生';
// 身分証のアイコン（シルエットか手に入れた仲間）・枠（0金・1銀・2緑）・自己紹介・フレンドコード
let teacherIcon={kind:'sil',gender:'f'},teacherFrame=0,teacherIntro='',teacherFav=null,playerCode=makePlayerCode();
const sanitizeFav=(v,owned)=>typeof v==='string'&&owned.includes(v)?v:null;
function makePlayerCode(){return String(Math.floor(Math.random()*1e8)).padStart(8,'0');}
function sanitizeTeacherIcon(v,owned){
  if(v&&v.kind==='sil'&&(v.gender==='m'||v.gender==='f'))return {kind:'sil',gender:v.gender};
  if(v&&v.kind==='char'&&typeof v.name==='string'&&owned.includes(v.name))return {kind:'char',name:v.name};
  return {kind:'sil',gender:'f'};
}
const sanitizeFrame=v=>Number.isInteger(v)&&v>=0&&v<=2?v:0;
const sanitizeIntro=v=>typeof v==='string'?Array.from(v.trim()).slice(0,60).join(''):'';
const TEACHER_SILHOUETTE={
  f:'<svg viewBox="0 0 64 64"><path d="M32 9c-10 0-15 7-15 16v8c0 6 2 11 5 14l-2 9h26l-2-9c3-3 5-8 5-14v-8c0-9-5-16-17-16z"/><path d="M12 60c0-13 8-20 20-20s20 7 20 20z"/></svg>',
  m:'<svg viewBox="0 0 64 64"><circle cx="32" cy="22" r="11"/><path d="M21 19c0-8 5-12 11-12s11 4 11 12c-3-3-7-4-11-4s-8 1-11 4z"/><path d="M12 60c0-14 8-22 20-22s20 8 20 22z"/></svg>'
};
function sanitizeTeacherName(v){
  const t=typeof v==='string'?Array.from(v.trim()).slice(0,8).join(''):'';
  return t||'先生';
}
const claimedChapters=new Set(),claimedAchievements=new Set();
const clearedMissionCount=()=>campaignSave.cleared-campaignSave.pending.length;
const ACHIEVEMENT_GROUPS=[
  {id:'mission',title:'作戦実績',unit:'クリア数',mark:'✦',value:clearedMissionCount,entries:[
    [1,'初めての実習',300],[5,'頼れる実習班',200],[10,'学園の精鋭',300],[15,'街を守る迎撃士',500]
  ]},
  {id:'roster',title:'キャラ獲得',unit:'所持キャラ数',mark:'◆',value:()=>owned.length,entries:[
    [5,'仲間が集まる教室',150],[10,'広がる迎撃班',250],[12,'にぎわう学園',350],[15,'大所帯の迎撃士科',500]
  ]},
  {id:'teacher',title:'先生レベル',unit:'先生Lv.',mark:'✧',value:()=>teacherProgress().level,entries:[
    [3,'新任の手応え',150],[5,'頼れる先生',250],[10,'実習を導く先生',350],[15,'学園の指導役',500]
  ]},
  {id:'student',title:'キャラレベル',unit:'最高キャラLv.',mark:'⬟',value:()=>owned.reduce((best,id)=>Math.max(best,studentLevelOf(studentLevels[id])),0),entries:[
    [5,'実戦で得た手応え',150],[10,'育った迎撃士',250],[20,'歴戦の迎撃士',350],[30,'学園随一の迎撃士',500]
  ]}
];
const ACHIEVEMENTS=ACHIEVEMENT_GROUPS.flatMap(group=>group.entries.map(([count,title,coins])=>({
  id:group.id+'-'+count,group,count,title,coins
})));
function claimAchievement(id){
  const entry=ACHIEVEMENTS.find(a=>a.id===id);
  if(!entry||claimedAchievements.has(id)||entry.group.value()<entry.count)return 0;
  claimedAchievements.add(id);coins+=entry.coins;save();return entry.coins;
}
function renderAchievements(){
  const values=new Map(ACHIEVEMENT_GROUPS.map(group=>[group,group.value()]));
  const reached=a=>values.get(a.group)>=a.count;
  const ready=ACHIEVEMENTS.filter(a=>reached(a)&&!claimedAchievements.has(a.id)).length;
  $('achievementsHint').textContent=ready?`未受取の報酬 ${ready}件`:'実績を確認する';
  // 受け取れる報酬があるときは、学園からの手紙と同じように数の印を付けて、ボタンを光らせる
  $('achievementsBtn').dataset.reward=String(ready>0);
  $('achievementBadge').hidden=!ready;
  $('achievementBadge').textContent=ready>99?'99+':String(ready);
  if(!$('achievementsOv').classList.contains('show'))return;
  const achieved=ACHIEVEMENTS.filter(reached).length;
  $('achievementTotal').textContent=`実績達成 ${achieved} / ${ACHIEVEMENTS.length}`;
  $('achievementUnclaimed').textContent=ready?`受け取れる報酬 ${ready}件`:`報酬受取済み ${claimedAchievements.size}件`;
  $('achievementClaimAll').disabled=!ready;
  $('achievementProgress').max=ACHIEVEMENTS.length;$('achievementProgress').value=achieved;
  const list=$('achievementsList');list.replaceChildren();
  for(const group of ACHIEVEMENT_GROUPS){
    const panel=document.createElement('section'),heading=document.createElement('h3');
    const current=document.createElement('span'),entries=ACHIEVEMENTS.filter(a=>a.group===group);
    panel.className='achievement-group';panel.dataset.group=group.id;
    heading.textContent=group.title;
    current.textContent=`${group.unit} ${values.get(group)}`;
    heading.append(current);panel.append(heading);
    for(const a of entries){
      const row=document.createElement('div'),body=document.createElement('div');
      const title=document.createElement('strong'),details=document.createElement('small'),btn=document.createElement('button');
      const received=claimedAchievements.has(a.id),clearedGoal=reached(a);
      const medal=document.createElement('span'),progress=document.createElement('progress');
      medal.className='achievement-medal';medal.setAttribute('aria-hidden','true');medal.textContent=group.mark;
      progress.max=a.count;progress.value=Math.min(values.get(group),a.count);progress.setAttribute('aria-label',a.title+'の進捗');
      row.className='achievement-row';row.dataset.status=received?'claimed':clearedGoal?'ready':'locked';
      title.textContent=a.title;
      details.textContent=`${group.unit} ${progress.value} / ${a.count} ｜ ${numJP(a.coins)}コイン`;
      btn.className='chip';btn.type='button';btn.disabled=received||!clearedGoal;
      btn.textContent=received?'受取済み':btn.disabled?'未達成':'受け取る';
      btn.onclick=()=>{
        const amount=claimAchievement(a.id);
        if(!amount)return;
        $('coinTxt').textContent=numJP(coins);renderAchievements();
        $('achievementNotice').textContent=`${a.title}：${numJP(amount)}コインを受け取りました。`;
        $('achievementsTitle').focus?.({preventScroll:true});
      };
      body.append(title,details,progress);row.append(medal,body,btn);panel.appendChild(row);
    }
    list.appendChild(panel);
  }
}
// 受け取れる実績を、まとめて受け取る（1件ずつの処理と同じ条件・同じコイン）
$('achievementClaimAll').onclick=()=>{
  let count=0,total=0;
  for(const a of ACHIEVEMENTS){
    if(claimedAchievements.has(a.id)||a.group.value()<a.count)continue;
    claimedAchievements.add(a.id);coins+=a.coins;total+=a.coins;count++;
  }
  if(!count)return;
  save();
  $('coinTxt').textContent=numJP(coins);renderAchievements();
  $('achievementNotice').textContent=`${count}件の報酬を受け取りました（合計 ${numJP(total)}コイン）。`;
  $('achievementsTitle').focus?.({preventScroll:true});
  AUDIO.fx('coin');
};
const CAMPAIGN_CLEAR_COINS=100,TEACHER_CLEAR_XP=100;
const TEACHER_LEVEL_XP=1000;
function teacherProgress(total=teacherXP){
  const xp=campaignAmount(total);
  return {level:1+Math.floor(xp/TEACHER_LEVEL_XP),xp:xp%TEACHER_LEVEL_XP,need:TEACHER_LEVEL_XP};
}
function shareUrl(){
  return /^https?:/.test(location.protocol)?location.href.split('#')[0].split('?')[0]:'';
}
$('shareUrlInput').value=shareUrl()||'公開URLで開くと、ここに表示されます';
$('shareCopy').onclick=async()=>{
  const u=shareUrl(),input=$('shareUrlInput');
  if(!u){$('shareStatus').textContent='このファイルの開き方では共有できません。公開したURLで開いてください。';return;}
  try{await navigator.clipboard.writeText(u);$('shareStatus').textContent='コピーしました';}
  catch{input.select();document.execCommand?.('copy');$('shareStatus').textContent='選択しました。コピーしてください';}
};
$('settingsTitleBtn').onclick=()=>{
  if(run)return;
  document.querySelectorAll('.ov').forEach(el=>el.classList.remove('show'));
  $('titleOv').classList.add('show');
};
function openTeacherName(){
  $('teacherNameInput').value=teacherName;
  $('nameOv').classList.add('show');
  $('teacherNameInput').focus?.({preventScroll:true});
}
$('teacherIdCard').onclick=openIdMenu;
$('teacherIdCard').onkeydown=e=>{if(e.target===$('teacherIdCard')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openIdMenu();}};
$('teacherNameCancel').onclick=()=>$('nameOv').classList.remove('show');
$('teacherNameSave').onclick=()=>{
  teacherName=sanitizeTeacherName($('teacherNameInput').value);
  $('nameOv').classList.remove('show');
  renderTeacher();save();
};
function renderTeacher(){
  const p=teacherProgress(),level=`先生 Lv.${p.level}`;
  $('teacherName').textContent=teacherName;
  renderTeacherIcon();
  $('teacherLevel').textContent=level;
  $('teacherProgress').max=p.need;$('teacherProgress').value=p.xp;
  $('teacherXPText').textContent=`次のレベルまで ${p.need-p.xp} XP`;
  $('campaignTeacher').textContent=`${level}｜次のレベルまで ${p.need-p.xp} XP`;
}
// フレンドに送る自分のプロフィール（アイコン・枠・自己紹介・お気に入りキャラと凸数・アチーブメント数）
function myProfile(){
  const ic=teacherIcon.kind==='char'?charOf(teacherIcon.name):null;
  const fc=teacherFav?charOf(teacherFav):null;
  return {name:teacherName,icon:ic?{kind:'char',skin:ic.skin}:{kind:'sil',gender:teacherIcon.gender},frame:teacherFrame,intro:teacherIntro,
    fav:fc?{name:displayName(fc),skin:fc.skin,breaks:validLimit(limitLevels[teacherFav])}:null,ach:claimedAchievements.size};
}
function renderTeacherIcon(){
  const c=teacherIcon.kind==='char'?charOf(teacherIcon.name):null;
  $('teacherIconView').innerHTML=c?`<img alt="" src="assets/images/party-mini/${c.skin}.webp">`:TEACHER_SILHOUETTE[teacherIcon.gender];
  $('teacherIconBtn').className='campus-id-emblem teacher-frame-'+teacherFrame;
  $('teacherFavBtn').textContent='お気に入り：'+(teacherFav?displayName(charOf(teacherFav)):'なし');
}
// 身分証を押すと、変える項目を選ぶ画面が出る
function openIdMenu(){$('idMenuOv').classList.add('show');$('idNameBtn').focus?.({preventScroll:true});}
function closeIdMenu(){$('idMenuOv').classList.remove('show');}
$('idNameBtn').onclick=()=>{closeIdMenu();openTeacherName();};
$('idIconBtn').onclick=()=>{closeIdMenu();openProfile();};
$('idIntroBtn').onclick=()=>{closeIdMenu();openIntro();};
$('idFavBtn').onclick=()=>{closeIdMenu();openFav();};
$('idMenuClose').onclick=closeIdMenu;
// アイコンと枠（下書きを作って、決定で反映する）
let profileDraft=null;
function openProfile(){
  profileDraft={icon:{...teacherIcon},frame:teacherFrame};
  renderProfileDraft();
  $('profileOv').classList.add('show');
}
function renderProfileDraft(){
  const d=profileDraft;
  document.querySelectorAll('#profileOv [data-gender]').forEach(b=>b.classList.toggle('on',d.icon.kind==='sil'&&d.icon.gender===b.dataset.gender));
  document.querySelectorAll('#profileOv [data-frame]').forEach(b=>b.classList.toggle('on',Number(b.dataset.frame)===d.frame));
  const box=$('profileChars');
  box.replaceChildren(...owned.map(name=>{
    const c=charOf(name);if(!c)return null;
    const b=document.createElement('button');
    b.type='button';b.className='profile-pick'+(d.icon.kind==='char'&&d.icon.name===name?' on':'');
    b.setAttribute('aria-label',displayName(c));
    b.innerHTML=`<img alt="" src="assets/images/party-mini/${c.skin}.webp">`;
    b.onclick=()=>{d.icon={kind:'char',name};renderProfileDraft();};
    return b;
  }).filter(Boolean));
}
document.querySelectorAll('#profileOv [data-gender]').forEach(b=>b.onclick=()=>{profileDraft.icon={kind:'sil',gender:b.dataset.gender};renderProfileDraft();});
document.querySelectorAll('#profileOv [data-frame]').forEach(b=>b.onclick=()=>{profileDraft.frame=Number(b.dataset.frame);renderProfileDraft();});
$('profileCancel').onclick=()=>$('profileOv').classList.remove('show');
$('profileSave').onclick=()=>{
  teacherIcon={...profileDraft.icon};teacherFrame=profileDraft.frame;
  $('profileOv').classList.remove('show');
  renderTeacherIcon();save();
};
// 自己紹介文
function openIntro(){$('introEditInput').value=teacherIntro;$('introOv').classList.add('show');}
$('introCancel').onclick=()=>$('introOv').classList.remove('show');
$('introSave').onclick=()=>{teacherIntro=sanitizeIntro($('introEditInput').value);$('introOv').classList.remove('show');save();};
// お気に入りキャラ
let favDraft=null;
function openFav(){favDraft=teacherFav;renderFavDraft();$('favOv').classList.add('show');}
function renderFavDraft(){
  $('favEditChars').replaceChildren(...owned.map(name=>{
    const c=charOf(name);if(!c)return null;
    const b=document.createElement('button');
    b.type='button';b.className='profile-pick'+(favDraft===name?' on':'');
    b.setAttribute('aria-label','お気に入り '+displayName(c));
    b.innerHTML=`<img alt="" src="assets/images/party-mini/${c.skin}.webp">`;
    b.onclick=()=>{favDraft=name;renderFavDraft();};
    return b;
  }).filter(Boolean));
  $('favEditNone').classList.toggle('on',favDraft===null);
}
$('favEditNone').onclick=()=>{favDraft=null;renderFavDraft();};
$('favCancel').onclick=()=>$('favOv').classList.remove('show');
$('favSave').onclick=()=>{teacherFav=favDraft;$('favOv').classList.remove('show');renderTeacherIcon();save();};
$('teacherIconBtn').onclick=e=>{e.stopPropagation();openProfile();};
$('teacherFavBtn').onclick=e=>{e.stopPropagation();openIdMenu();};
function creditCompletedChapters(){
  const bonuses=[];
  for(const chapter of CAMPAIGN_CHAPTERS){
    const finalIndex=campaignIndex(chapter.lastStage);
    if(finalIndex<0||campaignSave.cleared<=finalIndex||claimedChapters.has(chapter.id))continue;
    const xp=Math.min(CHAPTER_CLEAR_XP,999999-teacherXP);
    teacherXP+=xp;coins+=CHAPTER_CLEAR_COINS;normalTickets+=CHAPTER_CLEAR_TICKETS;claimedChapters.add(chapter.id);
    bonuses.push({name:chapter.name,coins:CHAPTER_CLEAR_COINS,xp,tickets:CHAPTER_CLEAR_TICKETS});
  }
  return bonuses;
}
function unlockBladeStudent(){
  if(campaignSave.cleared<1||owned.includes(BLADE_STUDENT))return false;
  owned.push(BLADE_STUDENT);return true;
}
const PERFECT_CLEAR_COINS=100;
let campaignRatings=Object.create(null);
const starsText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function ratingTimeLabel(seconds){return Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒';}
function ratingTimeLimit(stage){
  const spawnTime=stage.waves.reduce((sum,n,i)=>sum+Math.max(0,Math.ceil(n/waveBurst(i+1))-1)*waveInterval(stage,i+1),0);
  return Math.ceil((spawnTime+stage.waves.length*16+(stageBoss(stage)?45:0))/5)*5;
}
function campaignRating(stage,seconds,down,breaches,rescued=0){
  if(campaignIndex(stage?.id)<0||!Number.isSafeInteger(seconds)||seconds<0||seconds>86400||
    !Number.isSafeInteger(down)||down<0||down>COOP_SLOTS*MAX_PARTY||
    !Number.isSafeInteger(breaches)||breaches<0||breaches>stage.waves.reduce((sum,n)=>sum+n,0))return null;
  const m=missionObjective(stage),total=m?.rescueOffsets?.length??0;
  if(!Number.isSafeInteger(rescued)||rescued<0||rescued>total)return null;
  const checks=m?.kind==='explore'?[true,seconds<=m.starLimit,down===0]:
    m?.kind==='rescue'?[true,rescued===total,down===0]:[true,down===0,breaches===0];
  return {stars:checks.filter(Boolean).length,seconds,down,breaches,rescued,target:m?.starLimit??0,checks};
}
function readCampaignRatings(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const stage of CAMPAIGN){
    const r=raw[stage.id],idx=campaignIndex(stage.id);
    const valid=missionCleared(stage,idx)&&campaignRating(stage,r?.seconds,r?.down,r?.breaches,r?.rescued??0);
    // A past 3-star award stays claimed if the target is retuned.
    if(valid&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)
      out[stage.id]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches,rescued:r.rescued??0};
  }
  return out;
}
function renderCampaignReport(stage,loot){
  const panel=$('campaignReport'),r=loot?.rating;
  panel.hidden=!r;
  if(!r)return;
  $('reportStage').textContent=(stage.training?'':missionNumber(stage)+' ')+stage.title;
  $('reportStars').textContent=starsText(r.stars);
  $('reportStars').setAttribute('aria-label','星'+r.stars+'つ（3つ満点）');
  const checks=$('reportChecks');checks.replaceChildren();
  const m=missionObjective(stage);
  const items=m?.kind==='explore'?[['探索目標を達成','達成'],['目標時間内',ratingTimeLabel(r.seconds)+' / '+ratingTimeLabel(m.starLimit)+'以内'],['戦闘不能者なし',r.down+'人 / 目標0人']]:
    m?.kind==='rescue'?[['救出目標を達成','撤収完了'],['救助対象を全員救出',r.rescued+'人 / 全'+m.rescueOffsets.length+'人'],['戦闘不能者なし',r.down+'人 / 目標0人']]:
    [['ステージクリア','達成'],['戦闘不能',r.down+'人 / 目標0人'],['防衛線の突破',r.breaches+'体 / 目標0体']];
  for(const [i,[label,score]] of items.entries()){
    const row=document.createElement('li'),info=document.createElement('span'),state=document.createElement('strong');
    info.textContent=label+'：'+score;state.textContent=r.checks[i]?'達成':'未達成';state.className=r.checks[i]?'report-pass':'report-fail';
    row.append(info,state);checks.appendChild(row);
  }
  $('reportBest').textContent='最高評価：'+starsText(loot.bestStars);
  $('reportPerfect').textContent=stage.training?'':loot.perfectCoins?'初の★3達成！ 追加コイン ＋'+numJP(loot.perfectCoins):loot.bestStars===3?'★3の追加報酬は受取済み':'初めて★3を取ると追加コイン ＋'+numJP(PERFECT_CLEAR_COINS);
}
function creditMission(stage,rating=null){
  const index=campaignIndex(stage?.id);
  if(index<0||index>campaignSave.cleared)return null;
  const first=!missionCleared(stage,index);
  const [points]=first?stage.first:stage.repeat;
  campaignSave.academyPoints=campaignAmount(campaignSave.academyPoints+points);
  if(index===campaignSave.cleared)campaignSave.cleared=index+1;
  else if(first)campaignSave.pending=campaignSave.pending.filter(id=>id!==stage.id);
  const previousLevel=teacherProgress().level;
  const earnedXP=Math.min(TEACHER_CLEAR_XP,999999-teacherXP);
  teacherXP+=earnedXP;
  const earnedCoins=first?CAMPAIGN_CLEAR_COINS:0;
  // 経験値の書は初回クリアの報酬（繰り返しクリアでは増えない）
  const expBook=first?1:0;
  expBooks=Math.min(9999,expBooks+expBook);
  const prior=campaignRatings[stage.id];
  const perfectCoins=rating?.stars===3&&prior?.stars!==3?PERFECT_CLEAR_COINS:0;
  if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds)){
    const {stars,seconds,down,breaches,rescued=0}=rating;campaignRatings[stage.id]={stars,seconds,down,breaches,rescued};
  }
  const bestStars=campaignRatings[stage.id]?.stars??0;
  coins+=earnedCoins+perfectCoins;
  const newBlade=unlockBladeStudent();
  const chapterBonuses=creditCompletedChapters();
  save();
  return {points,first,coins:earnedCoins,teacherXP:earnedXP,chapterBonuses,newBlade,rating,bestStars,perfectCoins,previousLevel,teacherLevel:teacherProgress().level,expBook};
}
const CHALLENGE_LEVEL=10, CHALLENGE_PHASES=Array(RUN_PHASES).fill(0);
const CHALLENGE_PRIZES=[
  {phase:2,coins:500},{phase:3,coins:500}
];
const CHALLENGE_FIELD={pace:1.48,hp:.92,fast:.24,tank:.13,color:['#241a40','#152f42']};
let challengeSave={month:null,best:0};
function japanChallengeMonth(now=Date.now()){
  const d=new Date(now+9*60*60*1000);
  return d.getUTCFullYear()*12+d.getUTCMonth();
}
function rewardMonth(){return Math.max(challengeSave.month??0,japanChallengeMonth());}
function readChallengeSave(v){
  return Number.isSafeInteger(v?.month)&&v.month>=24000&&v.month<=120000
    ?{month:v.month,best:Number.isSafeInteger(v.best)?Math.max(0,Math.min(CHALLENGE_PHASES.length,v.best)):0}
    :{month:null,best:0};
}
function monthText(month){return `${Math.floor(month/12)}年${month%12+1}月`;}
function renderChallenge(){
  const month=rewardMonth(),teacher=teacherProgress(),unlocked=teacher.level>=CHALLENGE_LEVEL;
  const best=challengeSave.month===month?challengeSave.best:0;
  $('challengeCurrentMonth').textContent=`${monthText(month)}の演習`;
  $('challengeReset').textContent=`次回更新 ${monthText(month+1)}1日 00:00（日本時間）`;
  const xpLeft=Math.max(0,(CHALLENGE_LEVEL-1)*TEACHER_LEVEL_XP-teacherXP);
  $('challengeStatus').textContent=unlocked?`今月の到達記録：${best} / ${CHALLENGE_PHASES.length} フェーズクリア`:
    `先生Lv.${CHALLENGE_LEVEL}で解放｜現在 Lv.${teacher.level}・あと ${numJP(xpLeft)} XP`;
  $('challengeStart').disabled=$('challengeHost').disabled=!unlocked;
  $('challengeStart').textContent=unlocked?'1人で出撃':'先生Lv.10で解放';
  $('challengePhases').replaceChildren(...CHALLENGE_PHASES.map((_,i)=>{
    const node=document.createElement('li'),phase=i+1;
    node.textContent=phase;node.dataset.state=phase<=best?'cleared':phase===best+1?'next':'pending';
    if(CHALLENGE_PRIZES.some(prize=>prize.phase===phase))node.classList.add('milestone');
    node.setAttribute('aria-label',`フェーズ ${phase} ${phase<=best?'クリア済み':'未クリア'}`);
    return node;
  }));
  const table=$('challengeRewards');table.replaceChildren();
  for(const prize of CHALLENGE_PRIZES){
    const row=document.createElement('li'),title=document.createElement('strong'),amount=document.createElement('span'),status=document.createElement('small');
    title.textContent=`フェーズ ${prize.phase} クリア`;
    amount.textContent=`${numJP(prize.coins)}コイン`;
    status.textContent=best>=prize.phase?'受取済み':'未達成';
    status.className=best>=prize.phase?'claimed':'';row.dataset.claimed=String(best>=prize.phase);
    row.append(title,amount,status);table.appendChild(row);
  }
}
function showChallenge(){
  if(run||N.mode)return;
  $('menuOv').classList.remove('show');$('challengeOv').classList.add('show');
  renderChallenge();$('challengeTitle').focus?.();
}
function startChallenge(){
  if(run||N.mode||teacherProgress().level<CHALLENGE_LEVEL)return;
  const team=netParty(party);
  if(!team.length)return;
  run=makeChallengeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,rewardMonth());
  $('challengeOv').classList.remove('show');$('campRetreat').textContent='チャレンジから撤退';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
function newChallenge(month){return {month,cleared:0,awards:[],expired:false};}
function makeChallengeRun(groups,online,month){
  reseed('challenge-'+month);
  const r=makeRun(groups,online);
  r.challenge=newChallenge(month);r.need=CHALLENGE_PHASES[0];
  return r;
}
function afterChallenge(){
  run=null;fightUI(false);
  $('cardOv').classList.remove('show');$('overOv').classList.remove('show');
  $('campRetreat').hidden=true;hud.style.display='none';
  showChallenge();
}
function challengeExpired(){
  if(!run?.challenge||run.over||N.role==='guest'||rewardMonth()===run.challenge.month)return false;
  run.challenge.expired=true;run.paused=false;$('cardOv').classList.remove('show');gameOver();
  return true;
}
// ソロ・ホスト・ゲストとも、自分のセーブに対して同じ受取処理を使う。
function claimChallenge(R){
  const q=R.challenge;
  if(q.expired||q.month!==rewardMonth()||teacherProgress().level<CHALLENGE_LEVEL)return;
  const before=challengeSave.month===q.month?challengeSave.best:0;
  if(q.cleared<=before)return;
  for(const prize of CHALLENGE_PRIZES){
    if(prize.phase<=before||prize.phase>q.cleared)continue;
    coins+=prize.coins;R.coins+=prize.coins;
    q.awards.push(prize.phase);
  }
  challengeSave={month:q.month,best:q.cleared};
  save();
}
function challengePhaseClear(R){
  if(R!==run||!R.challenge||R.over||R.paused||R.phaseT<PHASE_SECONDS||challengeExpired())return;
  const q=R.challenge;
  q.cleared=R.phase;
  claimChallenge(R);
  if(R.phase===CHALLENGE_PHASES.length){R.won=true;gameOver();}
  else{phaseChest(R);advancePhase(R);}
}

function showCampaign(){
  $('menuOv').classList.remove('show');
  const screen=$('campaignOv');
  screen.classList.add('show');
  screen.scrollTop=0;
  renderCampaign();
  $('chapterTitle').focus?.({preventScroll:true});
}
function renderCampaignStamina(){
  const {amount,nextIn}=staminaStatus();
  $('campaignStock').textContent=`${staminaLabel()}`+
    (nextIn?`（次の回復まで約${Math.ceil(nextIn/60000)}分）`:'');
  const short=amount<CAMPAIGN_GROWTH.cost;
  $('missionSolo').disabled=$('missionHost').disabled=short;
  $('missionSolo').textContent=short?'スタミナ不足':`ソロで出撃 · スタミナ ${CAMPAIGN_GROWTH.cost}`;
}
function renderCampaign(){
  renderTeacher();
  renderCampaignStamina();
  const current=campaignIndex(selectedMission);
  if(current<0||current>campaignSave.cleared)selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,CAMPAIGN.length-1)].id;
  const stage=campaignStage(selectedMission);
  const chapter=campaignChapter(stage);
  const chapterIndex=CAMPAIGN_CHAPTERS.indexOf(chapter);
  const tabs=$('chapterTabs');
  tabs.replaceChildren(...CAMPAIGN_CHAPTERS.map((c,i)=>{
    const b=document.createElement('button'),label=document.createElement('b'),status=document.createElement('small');
    b.type='button';b.disabled=chapterStart(i)>campaignSave.cleared;
    label.textContent=c.name;
    status.textContent=b.disabled?'前章クリアで解放':c.title;
    b.append(label,status);b.setAttribute('aria-pressed',String(c===chapter));
    b.onclick=()=>{
      if(c===chapter||b.disabled)return;
      selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,campaignIndex(c.lastStage))].id;
      renderCampaign();
      $('chapterTabs').children[i]?.focus?.({preventScroll:true});
    };
    return b;
  }));
  const art=$('chapterOneArt'),src=chapterIndex===0?art.dataset.src:CHAPTER_COVERS[chapter.id];
  if(src&&art.getAttribute('src')!==src)art.setAttribute('src',src);
  art.hidden=!src;art.alt=chapter.alt;
  $('chapterCover').dataset.chapter=chapter.id;
  $('chapterNumber').textContent='CHAPTER '+String(chapterIndex+1).padStart(2,'0');
  $('chapterName').textContent=chapter.name;
  $('chapterSubtitle').textContent=chapter.title;
  $('chapterCaption').textContent=chapter.caption;
  $('chapterBonusInfo').textContent=chapter?`${chapter.name} 初クリア報酬：${numJP(CHAPTER_CLEAR_COINS)}コイン＋先生経験値${numJP(CHAPTER_CLEAR_XP)}＋恒常チケット${CHAPTER_CLEAR_TICKETS}枚`+
    (claimedChapters.has(chapter.id)?'（受取済み）':''):'';
  const list=$('campaignList');list.replaceChildren();
  for(let i=chapterStart(chapterIndex);i<=campaignIndex(chapter.lastStage);i++){
    const s=CAMPAIGN[i],b=document.createElement('button');b.type='button';b.className='chip campaignStage'+(s===stage?' sel':'');
    b.textContent=missionNumber(s)+' '+s.title+'　'+(missionCleared(s,i)?'クリア済':i>campaignSave.cleared?'未解放':'出撃可');
    const rating=campaignRatings[s.id];
    if(rating){const tag=document.createElement('small');tag.className='mission-stars';tag.textContent=starsText(rating.stars);
      tag.setAttribute('aria-label','最高評価 星'+rating.stars+'つ');b.appendChild(tag);}
    b.disabled=i>campaignSave.cleared;b.setAttribute('aria-pressed',String(s===stage));
    b.onclick=()=>{selectedMission=s.id;renderCampaign();openQuest();list.children[i-chapterStart(chapterIndex)]?.focus?.({preventScroll:true});};
    list.appendChild(b);
  }
  const best=campaignRatings[stage.id];
  const m=missionObjective(stage);
  const criteria=m?.kind==='explore'?`探索目標を達成・${ratingTimeLabel(m.starLimit)}以内・戦闘不能者なし（復帰しても記録）`:
    m?.kind==='rescue'?'救出目標を達成・救助対象を全員救出・戦闘不能者なし（復帰しても記録）':'ステージクリア・戦闘不能0人・防衛線の突破0体';
  $('missionRatingInfo').textContent='星：各条件の達成で★1｜'+criteria+'\n'+
    '最高評価：'+(best?starsText(best.stars):'未評価')+' ｜ 初めて★3で追加'+PERFECT_CLEAR_COINS+'コイン';
  $('missionTitle').textContent=stage.title;
  $('missionBrief').textContent=stage.intro+(m?.kind==='explore'?' 目標時間3分以内で追加の星。任務の制限時間は8分です。':'');
  const [p]=stage.first,[rp]=stage.repeat;
  const joinReward=stage.id===CAMPAIGN[0].id&&!owned.includes(BLADE_STUDENT)?`\n初回加入：${BLADE_STUDENT}（近接）`:``;
  $('missionReward').textContent=`${stage.place}｜全${phaseCountOf(stage)}フェーズ（各${phaseSecondsOf(stage)/60}分）｜通常敵 ${waveTotal(stage.waves)}体\n出撃スタミナ ${CAMPAIGN_GROWTH.cost}｜参加キャラ経験値 ＋${CAMPAIGN_GROWTH.win}（敗北 ＋${CAMPAIGN_GROWTH.loss}）\nクリア：先生経験値 ＋${TEACHER_CLEAR_XP}｜学園ポイント ${p}（初回）／${rp}（再戦）\n初回クリア：${CAMPAIGN_CLEAR_COINS}コイン${joinReward}`;
}
// Campaign dialogue is entirely local presentation, never a networking prerequisite.
const STORY_ACTORS={
  tsubasa:['橘つばさ','#ffc88d'],shizuku:['水瀬しずく','#a3e7e9'],hinata:['あかり','#ffcb8b'],
  kanade:['黒瀬カナデ','#c1d2fa'],luna:['白銀ルナ','#d9caff'],
  miuraHinata:['三浦ひなた','#f2c6d6'],miuraYuto:['三浦悠斗','#bfe3ff'],
  braid:['雪城ふぶき','#c9d8ff'],
  teacher:['先生（あなた）','#ffe1a3'], narrator:['状況','#aec4dc']
};
const STORY_ART={"shizuku":"assets/images/story-art/shizuku.webp","hinata":"assets/images/story-art/hinata.webp","kanade":"assets/images/story-art/kanade.webp","luna":"assets/images/story-art/luna.webp"};
const STORY_SEASONS={"braid":{"listen":"assets/images/story-seasons/braid-listen.webp","speak":"assets/images/story-seasons/braid-speak.webp","concern":"assets/images/story-seasons/braid-concern.webp","relief":"assets/images/story-seasons/braid-relief.webp"},"luna":{"listen":"assets/images/story-seasons/luna-listen.webp","speak":"assets/images/story-seasons/luna-speak.webp","concern":"assets/images/story-seasons/luna-concern.webp","relief":"assets/images/story-seasons/luna-relief.webp","surprise":"assets/images/story-seasons/luna-surprise.webp","wary":"assets/images/story-seasons/luna-wary.webp"},"shizuku":{"listen":"assets/images/story-seasons/shizuku-listen.webp","speak":"assets/images/story-seasons/shizuku-speak.webp","concern":"assets/images/story-seasons/shizuku-concern.webp","relief":"assets/images/story-seasons/shizuku-relief.webp","surprise":"assets/images/story-seasons/shizuku-surprise.webp","wary":"assets/images/story-seasons/shizuku-wary.webp"},"miuraHinata":{"listen":"assets/images/story-seasons/miura-hinata-listen.webp","speak":"assets/images/story-seasons/miura-hinata-speak.webp","concern":"assets/images/story-seasons/miura-hinata-concern.webp","relief":"assets/images/story-seasons/miura-hinata-relief.webp","surprise":"assets/images/story-seasons/miura-hinata-surprise.webp","wary":"assets/images/story-seasons/miura-hinata-wary.webp"},"miuraYuto":{"listen":"assets/images/story-seasons/miura-yuto-listen.webp","speak":"assets/images/story-seasons/miura-yuto-speak.webp","concern":"assets/images/story-seasons/miura-yuto-concern.webp","relief":"assets/images/story-seasons/miura-yuto-relief.webp","surprise":"assets/images/story-seasons/miura-yuto-surprise.webp"},"hinata":{"listen":"assets/images/story-seasons/hinata-listen.webp","speak":"assets/images/story-seasons/hinata-speak.webp","concern":"assets/images/story-seasons/hinata-concern.webp","relief":"assets/images/story-seasons/hinata-relief.webp","surprise":"assets/images/story-seasons/hinata-surprise.webp","wary":"assets/images/story-seasons/hinata-wary.webp","resolve":"assets/images/story-seasons/hinata-resolve.webp"},"kanade":{"listen":"assets/images/story-seasons/kanade-listen.webp","speak":"assets/images/story-seasons/kanade-speak.webp","concern":"assets/images/story-seasons/kanade-concern.webp","relief":"assets/images/story-seasons/kanade-relief.webp"}};
// The expression art keeps its original facing; the base portrait now faces right.
const STORY_BASE_FACING={shizuku:1,hinata:1,kanade:-1,luna:1,tsubasa:-1,miuraHinata:1,miuraYuto:1,braid:1};
function storyPortraitSrc(actor,kind='listen'){
  if(actor==='tsubasa')return 'assets/ssr/tsubasa.webp';
  return STORY_SEASONS[actor]?.[kind==='reaction'?'speak':kind]??STORY_SEASONS[actor]?.listen??STORY_ART[actor];
}
function setStoryPortrait(portrait,actor,kind){
  const src=storyPortraitSrc(actor,kind);
  portrait.hidden=!src;
  if(!src)return;
  portrait.dataset.expression=kind;
  if(portrait.src!==src)portrait.src=src;
}
const STORY_SCENES={
  '1-1':{intro:{cast:['shizuku','hinata'],lines:[['teacher','救難信号を受信した。みんな、戦いの準備を。'],['hinata','迎撃砲の準備は任せて！','resolve'],['shizuku','……敵が近づいてる。まずは周りの安全を確保しよう。','concern'],['teacher','ここを守りきれば、取り残された人に手が届く。行こう。']]},
    outro:{cast:['shizuku','hinata'],lines:[['shizuku','最初の波は退けられたね。'],['hinata','先生、指示が早くて助かったよ！'],['teacher','ありがとう。次は住宅街の奥に入るよ。']]}},
  '1-2':{intro:{cast:['shizuku','hinata'],lines:[['shizuku','周りの敵が減ったね。今のうちに奥へ行こう。'],['hinata','救難信号の出どころ、絶対見つけよう。'],['teacher','気をつけて進もう、無理はしないで。']]},
    outro:{cast:['shizuku','hinata'],lines:[['hinata','この辺の資材、研究所の人が必要だと言ってなかったかな？ これで電撃銃を作れるかも！'],['shizuku','……先生、何か気配がするよ、まだ終わりじゃない。']]}},
  '1-3':{intro:{cast:['shizuku','hinata'],lines:[['teacher','電撃銃が使えるようになった。敵の動きが鈍くなるはず。'],['hinata','これで前より楽になるはず！'],['shizuku','ただ、敵は増えてる。落ち着いて、一体ずつ。']]},
    outro:{cast:['shizuku','hinata'],lines:[['shizuku','電撃で足が止まったね。助かった。'],['hinata','発信源に近い住宅街が見えてきたね。'],['teacher','あと少しだ。学園で行けるのはここまでだ、救出は君たちだけで向かってもらう。']]}},
  '1-4':{intro:{cast:['shizuku','hinata'],lines:[['teacher','ここから先は、君たちに任せるしかない、気をつけて。'],['shizuku','……私が前に出る。あかりは後ろを守って。'],['hinata','了解！ 絶対に倒れないでね。']]},
    outro:{cast:['miuraHinata','miuraYuto'],lines:[['miuraHinata','…………誰？ 弟には近づかないで。','speak'],['miuraYuto','お姉ちゃん、この人たち、助けてくれたの？','surprise'],['miuraHinata','……ありがとう。でも、まだ信用はしないから。','wary'],['shizuku','大丈夫だよ。学園で、ゆっくり話そう。']]}},
  '1-5':{intro:{cast:['shizuku','hinata'],lines:[['teacher','一連の戦闘で集まってきたか、ここで迎撃をする。'],['hinata','大群が来るよ！ 負けないんだから！'],['shizuku','……守るものが増えた。絶対に、ここで止める。']]},
    outro:{cast:['miuraHinata','miuraYuto'],lines:[['miuraYuto','わぁ、学園って大きいんだね！ すごい！','relief'],['miuraHinata','悠斗、勝手に走らないの。……皆さん、弟を助けてくれて、ありがとう。','relief'],['teacher','どういたしまして。学園は、次の場所へ出発する。'],['shizuku','先生、姉弟のこと、学園でちゃんと守ろうね。']]}}
};
let storyUI=null;
const storyLayers=['menuOv','campaignOv','questOv','eventOv','netOv','cardOv','overOv'];
function openStory(stage,part,done=null,returnTo=null){
  const scene=(stage?.story??STORY_SCENES[stage?.id])?.[part];
  // ストーリーがないステージは、読み終わった扱いにして次へ進める
  if(!scene){done?.();return;}
  closeStory(false,false);
  storyUI={stage,part,scene,index:0,done,returnTo,slots:[...(scene.cast??[]),null,null].slice(0,2),lastSpeaker:null};
  $('storyFrame').dataset.place=stage.id;
  const chapter=stage.event?EVENT_CHAPTERS[stage.chapterIndex]:campaignChapter(stage);
  const frame=$('storyFrame');frame.dataset.event=String(!!stage.event);
  if(stage.event)frame.style.setProperty('--event-backdrop',`url("${eventBackdrop(stage)}")`);
  $('storyContext').textContent=(stage.event?EVENT_NAME+'　':'')+chapter.name+'　'+chapter.title+'　｜　'+(part==='intro'?'出撃前':'作戦終了');
  $('storyMission').textContent=stage.place+'　'+stage.title;
  $('storySkip').textContent=part==='intro'&&!done?'閉じる':'スキップ';
  for(const layer of storyLayers)$(layer).inert=true;
  renderStory();
  $('storyOv').classList.add('show');
  $('storyBox').focus?.();
}
function renderStory(){
  const {index,scene,part,done,returnTo}=storyUI, [id,line,mood='listen']=scene.lines[index], [name,color]=STORY_ACTORS[id];
  $('storyName').textContent=name;
  $('storyText').textContent=line;
  $('storyBox').style.setProperty?.('--speakerAccent',color);
  // 話している人が立ち絵を持つなら、必ず画面に出す。空きがあればそこへ、なければ直前に話していない側と入れ替える
  const slots=storyUI.slots;
  if(storyPortraitSrc(id,mood)&&!slots.includes(id)){
    const free=slots.indexOf(null);
    slots[free>=0?free:(slots[0]===storyUI.lastSpeaker?1:0)]=id;
  }
  ['storyLeft','storyRight'].forEach((key,i)=>{
    const portrait=$(key),actor=slots[i],speaking=actor===id;
    if(!actor){portrait.hidden=true;portrait.classList.remove('speaking');return;}
    const expression=speaking?mood:'listen';
    const baseDirection=actor==='kanade'&&storyPortraitSrc(actor,expression)===STORY_ART.kanade?1:STORY_BASE_FACING[actor];
    portrait.dataset.flip=String((baseDirection??(i===0?1:-1))!==(i===0?1:-1));
    setStoryPortrait(portrait,actor,expression);
    portrait.classList[speaking?'add':'remove']('speaking');
  });
  storyUI.lastSpeaker=id;
  const last=index===scene.lines.length-1;
  const action=last?(part==='outro'&&returnTo===$('overStoryBtn')?'リザルトへ戻る':done?'出撃する':'閉じる'):'次へ';
  $('storyBox').setAttribute('aria-label',name+'。'+line+'。'+action);
  $('storyAdvance').textContent=`${index+1} / ${scene.lines.length}　${action} ›`;
}
function closeStory(finish=true,restore=true){
  if(!storyUI)return;
  const state=storyUI;storyUI=null;
  $('storyOv').classList.remove('show');
  for(const layer of storyLayers)$(layer).inert=false;
  if(finish&&state.done)state.done();
  else if(restore)state.returnTo?.focus?.();
}
function advanceStory(){
  if(!storyUI)return;
  if(storyUI.index+1>=storyUI.scene.lines.length)closeStory();
  else{storyUI.index++;renderStory();}
}
function showCampaignRadio(){
  const entry=(run.stage?.story??STORY_SCENES[run.stage?.id])?.radio?.[run.phase-1],box=$('radioLine');
  box.replaceChildren();box.hidden=!entry;
  if(!entry)return;
  const [actor,line,mood='listen']=entry,[name]=STORY_ACTORS[actor],src=storyPortraitSrc(actor,mood);
  if(src){const img=document.createElement('img');img.src=src;img.alt='';box.appendChild(img);}
  const caption=document.createElement('span'),speaker=document.createElement('b'),speech=document.createElement('span');
  speaker.textContent=name+'｜無線';speech.textContent=line;caption.append(speaker,speech);box.appendChild(caption);
}
$('storyBox').onclick=advanceStory;
$('overStoryBtn').onclick=()=>{if(run?.won&&run.stage)openStory(run.stage,'outro',null,$('overStoryBtn'));};
$('clearBanner').onclick=()=>{if(typeof revealResult==='function')revealResult();};
$('storySkip').onclick=()=>closeStory();
$('netStoryIntro').onclick=()=>{
  if((N.mode==='lobby'||N.mode==='waiting')&&!run)openStory(coopStage(N.mission),'intro',null,$('netStoryIntro'));
};
addEventListener('keydown',e=>{
  if(!storyUI)return;
  if(e.key==='Escape'){e.preventDefault();closeStory(false);return;}
  if(e.key==='Tab'){e.preventDefault();(document.activeElement===$('storyBox')?$('storySkip'):$('storyBox')).focus?.();}
});

function afterCampaign(runResult){
  const stage=runResult?.stage,i=campaignIndex(stage?.id);
  if(i>=0)selectedMission=runResult.won&&i+1<CAMPAIGN.length&&i+1<=campaignSave.cleared?CAMPAIGN[i+1].id:stage.id;
  run=null;fightUI(false);
  $('campRetreat').hidden=true;$('overOv').classList.remove('show');hud.style.display='none';
  showCampaign();
}
function finishMission(){
  if(!run?.stage||run.over)return;
  run.won=true;run.over=true;
  if(run.stage.tutorial){finishTutorialBattle(true);return;}
  const m=missionObjective(run.stage);
  const seconds=Math.max(0,Math.ceil((m?run.missionT??0:run.t)-1e-8)),down=run.allies.filter(a=>a.dead||a.hp<=0||(m?.kind==='explore'||m?.kind==='rescue')&&a.wasDown).length;
  const r=run.stage?.training?drillRating(seconds,down,run.breachCount):campaignRating(run.stage,seconds,down,run.breachCount,rescueCount(run));
  run.reward=creditStageWin(run.stage,r);
  if(run.online&&!run.stage.training){
    const key=run.stage.event?'eventProgress':'progress',i=coopStageIndex(run.stage);
    for(const p of N.peers.values())if(p[key]===i)p[key]++;
  }
  soundEvent(run,'coin');showResult();
  if(run.online)N.snapshot();
}
function renderRoomStage(n){
  const s=coopStage(n.mission),isHost=n.role==='host'&&n.mode==='waiting',selectable=s&&!s.training;
  const pick=$('netMissionSelect'),label=$('netMissionLabel');
  $('netStoryIntro').hidden=!selectable||!(n.mode==='lobby'||n.mode==='waiting');
  pick.replaceChildren();pick.hidden=(!selectable&&!drillStage(n.mission)&&!breakStage(n.mission))||!isHost;
  label.textContent=n.challenge?`月替わりチャレンジ｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）・先生Lv.10以上`:drillStage(n.mission)?`訓練：${s.title}｜経験値の書 ${s.books}冊 / プレイヤー｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）`:breakStage(n.mission)?`訓練：${s.title}｜${BREAK_MATERIAL_LABELS[s.element]} ${s.materials}個 / プレイヤー`:s?(s.event?'期間限定クエスト：':'メインクエスト：')+s.title+(n.mode==='lobby'?'｜'+s.place:'')+(s.event?'｜スタミナ '+sortieCost(s)+'/人':'')+'｜全5フェーズ（各2分）':n.mode?'協力戦｜全5フェーズ（各2分）':'';
  if(breakStage(n.mission)&&isHost){
    const common=commonBreakTier(s,n);
    for(const stage of BREAK_TIERS[s.element]){
      const o=document.createElement('option');o.value=stage.id;o.disabled=stage.tier>common;
      o.textContent=DRILL_LABELS[stage.tier]+'｜'+BREAK_MATERIAL_LABELS[stage.element]+' '+stage.materials+'個'+(o.disabled?'（未解放の参加者あり）':'');pick.appendChild(o);
    }
    pick.value=s.id;
    if(s.tier>common)label.textContent+='｜全員が解放済みの難易度を選んでください。';
    return;
  }
  if(drillStage(n.mission)&&isHost){
    const common=Math.min(drillUnlocked,...[...n.peers.values()].map(p=>p.drillUnlocked));
    for(const stage of DRILL_STAGES){
      const o=document.createElement('option');o.value=stage.id;o.disabled=stage.tier>common;
      o.textContent=DRILL_LABELS[stage.tier]+'｜経験値の書 '+stage.books+'冊'+(o.disabled?'（未解放の参加者あり）':'');
      pick.appendChild(o);
    }
    pick.value=s.id;
    if(s.tier>common)label.textContent+='｜全員が解放済みの難易度を選んでください。';
    return;
  }
  if(!selectable||!isHost)return;
  const common=n.available(s);
  for(const [i,m] of (s.event?EVENT_STAGES:CAMPAIGN).entries()){
    const number=s.event?(m.chapterIndex+1)+'-'+(m.index%5+1):missionNumber(m);
    const o=document.createElement('option');o.value=m.id;o.textContent=number+' '+m.title+(i>common?'（未解放の参加者あり）':'');
    o.disabled=i>common;pick.appendChild(o);
  }
  pick.value=s.id;
  if(coopStageIndex(s)>common)label.textContent+='｜全員が解放済みの作戦を選んでください。';
  else if(s.event&&[...n.peers.values()].some(p=>staminaStatus(Date.now(),p.stamina).amount<sortieCost(s)))label.textContent+='｜スタミナ不足の参加者がいます。';
}

// 旧ガチャ版のIDは、初期版または同じ武器種の新SSRへ移す。
const LEGACY_VARIANTS=new Map([['水瀬しずく','レイン'],['朝日ひなた','ミナ'],['黒瀬カナデ','若葉みどり'],['白銀ルナ','灰原いろは']]);
function migrateRoster(s){
  const oldOwned=Array.isArray(s.owned)?[...new Set(s.owned.filter(n=>typeof n==='string'))]:[...STARTER];
  const oldParty=Array.isArray(s.party)?s.party:['レイン'];
  const mapped=id=>LEGACY_VARIANTS.get(id)??id;
  const nextOwned=[...new Set(oldOwned.map(mapped).filter(id=>!!charOf(id)))];
  if(!nextOwned.length)nextOwned.push(...STARTER);
  const nextParty=[...new Set(oldParty.map(mapped).filter(id=>nextOwned.includes(id)))].slice(0,MAX_PARTY);
  const ranks=loadLimitMap(s.limitLevels,nextOwned),pieces=loadLimitMap(s.limitPieces,nextOwned,LIMIT_PIECE_MAX);
  const changes=oldOwned.filter(id=>LEGACY_VARIANTS.has(id));
  const oldRanks=loadLimitMap(s.limitLevels,changes),oldPieces=loadLimitMap(s.limitPieces,changes,LIMIT_PIECE_MAX);
  for(const id of changes){
    const target=mapped(id);
    const invested=(ranks[target]||0)+(oldRanks[id]||0);
    const duplicate=oldOwned.includes(target)?1:0;
    ranks[target]=Math.min(LIMIT_MAX,invested);
    pieces[target]=Math.min(LIMIT_PIECE_MAX,(pieces[target]||0)+(oldPieces[id]||0)+duplicate+Math.max(0,invested-LIMIT_MAX));
  }
  return {owned:nextOwned,party:nextParty,ranks,pieces,migrated:changes.length>0};
}
const GACHA_COST=100,GACHA_SSR_PERCENT=5,GACHA_SR_PERCENT=10,GACHA_SR_CAP=10,GACHA_SSR_CAP=70;
function readGachaPity(raw){
  const result=Object.create(null);
  if(!raw||typeof raw!=='object')return result;
  function readCounts(counts,limited){
    const count=(n,max)=>Number.isSafeInteger(n)?Math.max(0,Math.min(max-1,n)):0;
    const ssrMisses=count(counts.ssrMisses,GACHA_SSR_CAP);
    return {srMisses:Math.min(ssrMisses,count(counts.srMisses,GACHA_SR_CAP)),ssrMisses,
      featuredNext:limited&&counts.featuredNext===true};
  }
  const valid=counts=>!!counts&&typeof counts==='object'&&!Array.isArray(counts);
  if(valid(raw.permanent))result.permanent=readCounts(raw.permanent,false);
  if(valid(raw.limited))result.limited=readCounts(raw.limited,true);
  else{
    // 旧版で開催済みだった限定は「紅の護衛」だけ。その回数を共通枠へ移す。
    const legacy=raw['limited:scarlet-escort'];
    if(valid(legacy))result.limited=readCounts(legacy,true);
  }
  return result;
}
// 学園からの手紙を追加する場合はここへ。id は配布・既読の記録に使うので公開後は変更・再利用しない。
const SCHOOL_MAIL=[
  {id:'apology-bug-2000',date:'2026-12-11',subject:'不具合のお詫び',
    body:'先生へ\n\n協力プレイやガチャなどで、ご迷惑をおかけしました。お詫びとして、2,000コインをお届けします。今後ともよろしくお願いします。\n\n迎撃学園 事務局',
    gift:{kind:'coins',amount:2000}},
  {id:'launch-celebration-3000',date:'2026-12-11',subject:'リリース記念プレゼント',
    body:'先生へ\n\n迎撃学園へようこそ！ リリースを記念して、3,000コインをお届けします。新しい仲間を迎えるときにお役立てください。\n\n迎撃学園 事務局',
    gift:{kind:'coins',amount:3000}},
  {id:'launch-celebration-tickets',date:'2026-12-11',subject:'リリース記念チケット',
    body:'先生へ\n\n迎撃学園のリリースを記念して、限定チケットを10枚お届けします。限定ガチャでお使いください。\n\n迎撃学園 事務局',
    gift:{kind:'limitedTickets',amount:10}},
  {id:'mailbox-open-v074',date:'2026-12-11',subject:'学園の郵便受けを開設しました',
    body:'先生へ\n\n学園からのご連絡や配布のお届け先として、郵便受けを用意しました。新しい手紙が届くと、学園メニューの封筒に件数が表示されます。\n\n迎撃学園 事務局'}
];
// gift は {kind:'points' または 'coins',amount:整数}、もしくは
// {kind:'pieces',student:'CHARS の name',amount:整数}。お知らせだけなら gift は省略。
let schoolMailRead=new Set(),schoolMailClaimed=new Set(),openMailId=null;
function readMailIds(ids){
  return new Set(Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)):[]);
}
function mailGift(m){
  const g=m.gift;
  return g&&Number.isSafeInteger(g.amount)&&g.amount>0&&g.amount<=999999&&
    (g.kind==='points'||g.kind==='coins'||g.kind==='limitedTickets'||g.kind==='expBooks'||(g.kind==='pieces'&&!!charOf(g.student)))?g:null;
}
function mailGiftName(g){
  return g.kind==='coins'?'コイン':g.kind==='points'?'学園ポイント':g.kind==='limitedTickets'?'限定チケット':g.kind==='expBooks'?'経験値の書':displayName(charOf(g.student))+'の専用ピース';
}
const activeSchoolMail=()=>SCHOOL_MAIL.slice().sort((a,b)=>b.date.localeCompare(a.date));
// ログインボーナス：ログインした日に1回受け取る。月・水・金はコイン100、それ以外は経験値の書5冊。
// 受け取った日は loginBonusDays に残し、画面の曜日表に赤丸で出す。
const LOGIN_BONUS_COINS=100,LOGIN_BONUS_BOOKS=5,LOGIN_COIN_WEEKDAYS=[1,3,5],LOGIN_WEEK_LABELS=['月','火','水','木','金','土','日'];
const localDateKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
let loginBonusDays=[];
const readLoginDays=raw=>Array.isArray(raw)?raw.filter(k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)).slice(-14):[];
const loginBonusOf=d=>{
  const coin=LOGIN_COIN_WEEKDAYS.includes(d.getDay());
  return {key:localDateKey(d),coin,gift:coin?{kind:'coins',amount:LOGIN_BONUS_COINS}:{kind:'expBooks',amount:LOGIN_BONUS_BOOKS}};
};
// 今週（月曜始まり）の7日分
const loginWeekDates=(now=new Date())=>{const dow=(now.getDay()+6)%7;return Array.from({length:7},(_,i)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()-dow+i));};
// 今日分を受け取る。受け取れたら付与した内容を返す（すでに受け取り済みなら null）
function claimLoginBonus(now=new Date()){
  const b=loginBonusOf(now);
  if(loginBonusDays.includes(b.key))return null;
  const isCoin=b.gift.kind==='coins',previous=isCoin?coins:expBooks,max=isCoin?Number.MAX_SAFE_INTEGER:9999;
  if(previous>max-b.gift.amount)return null;
  if(isCoin)coins+=b.gift.amount;else expBooks+=b.gift.amount;
  const before=loginBonusDays;
  loginBonusDays=[...before,b.key].slice(-14);
  if(!save()){
    if(isCoin)coins=previous;else expBooks=previous;
    loginBonusDays=before;
    return null;
  }
  return b.gift;
}
// 絵の中の7つのカード（月→日の順）。今週の日付と曜日の並びは絵と同じ。
function renderLoginBonus(justKey=null,now=new Date()){
  const todayKey=localDateKey(now);
  const cells=loginWeekDates(now).map((d,i)=>{
    const b=loginBonusOf(d),claimed=loginBonusDays.includes(b.key),cell=document.createElement('div');
    cell.className='login-day';cell.dataset.i=String(i);
    cell.setAttribute('aria-label',`${LOGIN_WEEK_LABELS[i]}曜日 ${d.getMonth()+1}/${d.getDate()}${b.key===todayKey?' 今日':''}${claimed?' 受け取り済み':''}`);
    if(claimed){
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
      svg.setAttribute('class','login-circle'+(b.key===justKey?' draw':''));
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d','M52 12 C82 10 92 30 90 52 C88 78 66 91 46 88 C20 85 8 66 12 44 C16 22 34 12 56 14');
      svg.append(path);cell.append(svg);
    }
    return cell;
  });
  $('loginWeek').replaceChildren(...cells);
  $('loginWeekLabel').textContent=`${now.getMonth()+1}月 ${now.getDate()}日の週`;
}
// 開いただけでは受け取らない。今日まだ受け取っていなければ「タップで受け取る」と出す。
function openLoginBonus(now=new Date()){
  const pending=!loginBonusDays.includes(localDateKey(now));
  renderLoginBonus(null,now);
  if(pending)AUDIO.fx('loginChime');
  $('loginResult').textContent=pending?'画面をタップして受け取る':'今日のボーナスは受け取り済みです。（タップで閉じる）';
  $('loginResult').classList.toggle('prompt',pending);
  $('loginOv').classList.add('show');
}
// 画面をタップしたら、赤丸を描いて受け取る
function tapLoginBonus(now=new Date()){
  if(!$('loginOv').classList.contains('show'))return;
  const gift=claimLoginBonus(now);
  // 受け取り済み（または受け取った後）の、もう一度のタップで閉じる
  if(!gift){closeLoginBonus();return;}
  AUDIO.fx('loginPen');
  renderLoginBonus(localDateKey(now),now);
  $('loginResult').textContent=`${gift.kind==='coins'?'コイン':'経験値の書'} ${gift.amount}${gift.kind==='coins'?'個':'冊'}を受け取りました！（タップで閉じる）`;
  $('loginResult').classList.remove('prompt');
}
function closeLoginBonus(){$('loginOv').classList.remove('show');renderMenu();}
$('loginOv').addEventListener('click',()=>tapLoginBonus());
// ログイン時、今日まだ受け取っていなければ開く（初回のチュートリアルが開いているときは開かない）
function maybeShowLoginBonus(now=new Date()){
  if(loginBonusDays.includes(localDateKey(now))||$('tutorialOv').classList.contains('show'))return;
  openLoginBonus(now);
}
function mailAttention(m){
  return !schoolMailRead.has(m.id)||!!mailGift(m)&&!schoolMailClaimed.has(m.id);
}
function renderMailBadge(){
  const count=activeSchoolMail().filter(mailAttention).length;
  $('mailBadge').hidden=!count;
  $('mailBadge').textContent=count>99?'99+':String(count);
  $('mailHomeHint').textContent=count?`未読・未受取 ${count}件`:'お知らせ・配布アイテム';
}
function renderSchoolMail(){
  const mails=activeSchoolMail(),m=mails.find(m=>m.id===openMailId);
  $('mailIntro').hidden=$('mailList').hidden=!!m;
  $('mailLetter').hidden=!m;
  if(m){
    const gift=mailGift(m),claimed=schoolMailClaimed.has(m.id),btn=$('mailClaim');
    $('mailSubject').textContent=m.subject;
    $('mailMeta').textContent=`迎撃学園 事務局 ／ ${m.date.replaceAll('-','.')}`;
    $('mailBody').textContent=m.body;
    $('mailGift').hidden=!gift;
    $('mailGift').textContent=gift?`添付：${mailGiftName(gift)} ×${numJP(gift.amount)}`:'';
    btn.hidden=!gift;
    btn.disabled=claimed||!gift||(gift.kind==='pieces'&&!owned.includes(gift.student));
    btn.textContent=claimed?'受け取り済み':btn.disabled&&gift?'対象キャラの入手後に受け取れます':'受け取る';
  }else{
    const rows=mails.map(m=>{
      const row=document.createElement('button'),title=document.createElement('strong'),state=document.createElement('span');
      row.type='button';row.className='chip mail-row';row.dataset.attention=String(mailAttention(m));
      title.textContent=m.subject;state.className='mail-state';
      const label=!schoolMailRead.has(m.id)?'未読':'既読';
      const gift=mailGift(m)?(schoolMailClaimed.has(m.id)?' ／ 受け取り済み':' ／ アイテム付き'):'';
      state.textContent=label+gift+' · '+m.date.replaceAll('-','.');
      row.append(title,state);
      row.onclick=()=>{
        openMailId=m.id;
        if(!schoolMailRead.has(m.id)){schoolMailRead.add(m.id);save();}
        $('mailStatus').textContent='';renderMailBadge();renderSchoolMail();$('mailSubject').focus?.();
      };
      return row;
    });
    if(!rows.length){const empty=document.createElement('p');empty.textContent='まだ手紙は届いていません。';rows.push(empty);}
    $('mailList').replaceChildren(...rows);
  }
}
function claimSchoolMail(){
  if(run||N.mode||!$('mailOv').classList.contains('show'))return;
  const m=activeSchoolMail().find(m=>m.id===openMailId),g=m&&mailGift(m);
  if(!g||schoolMailClaimed.has(m.id)||g.kind==='pieces'&&!owned.includes(g.student))return;
  const target=g.kind==='points'?campaignSave:g.kind==='pieces'?limitPieces:null;
  const key=g.kind==='pieces'?g.student:'academyPoints';
  const ticket=g.kind==='limitedTickets',book=g.kind==='expBooks';
  const previous=target?(target[key]??0):ticket?limitedTickets:book?expBooks:coins;
  const max=g.kind==='coins'?Number.MAX_SAFE_INTEGER:g.kind==='points'?999999:ticket?999:book?9999:LIMIT_PIECE_MAX;
  if(!Number.isSafeInteger(previous)||previous<0||previous>max-g.amount){
    $('mailStatus').textContent='所持上限を超えるため受け取れません。';return;
  }
  if(target)target[key]=previous+g.amount;else if(ticket)limitedTickets+=g.amount;else if(book)expBooks+=g.amount;else coins+=g.amount;
  schoolMailClaimed.add(m.id);
  if(!save(m.id)){
    if(target)target[key]=previous;else if(ticket)limitedTickets=previous;else if(book)expBooks=previous;else coins=previous;
    schoolMailClaimed.delete(m.id);
    $('mailStatus').textContent='保存できなかったため受け取れませんでした。別のタブを閉じ、ページを再読み込みしてお試しください。';
    return;
  }
  renderMailBadge();renderSchoolMail();$('mailListBack').focus?.();
  $('mailStatus').textContent=`${mailGiftName(g)} ×${numJP(g.amount)}を受け取りました。`;
}

let gachaPity=readGachaPity();
let skipSortiePick=false;
let controlScheme='stick';
let coins=GACHA_PREVIEW&&!previewEnded()?100000:0,normalTickets=0,limitedTickets=0,owned=[...STARTER],party=['レイン'],promotedStarter=null;
let limitLevels=Object.create(null),limitPieces=Object.create(null),rosterMigrated=false,growthMigrated=false;
try{
  const rawSave=gameStorage.getItem('dd_save');
  const s=JSON.parse(rawSave||'null');
  if(s){
    coins=s.coins??coins;
    normalTickets=campaignAmount(s.normalTickets);
    limitedTickets=campaignAmount(s.limitedTickets);
    const m=migrateRoster(s);
    owned=m.owned;party=m.party;limitLevels=m.ranks;limitPieces=m.pieces;rosterMigrated=m.migrated;
    promotedStarter=validPromotion(s.promotedStarter,owned);
    schoolMailRead=readMailIds(s.schoolMail?.read);
    schoolMailClaimed=readMailIds(s.schoolMail?.claimed);
    gachaPity=readGachaPity(s.gachaPity);
    if(rosterMigrated)try{
      const key='dd_save_pre_unique_roster';
      if(!gameStorage.getItem(key))gameStorage.setItem(key,rawSave);
    }catch{}
    studentBreaks=loadBreaks(s.studentBreaks,owned);breakMaterials=loadBreakMaterials(s.breakMaterials);
    studentLevels=loadStudentLevels(s.studentLevels,owned);
    // 突破の上限を超えたレベルは、上限まで下げる
    for(const id of owned)if(studentLevelOf(studentLevels[id])>levelCapOf(id))studentLevels[id]=levelCapOf(id);
    gearBag=readGears(s.gears);gearEquips=readGearEquips(s.equips,owned,gearBag);equipQuest=readEquipQuest(s.equipQuest);skipSortiePick=s.skipSortiePick===true;controlScheme=s.controlScheme==='drag'?'drag':'stick';
    gearSeq=gearBag.reduce((max,g)=>Math.max(max,g.id),0)+1;
    teacherName=sanitizeTeacherName(s.teacherName);
    teacherIcon=sanitizeTeacherIcon(s.teacherIcon,owned);teacherFrame=sanitizeFrame(s.teacherFrame);teacherIntro=sanitizeIntro(s.teacherIntro);
    playerCode=/^[0-9]{8}$/.test(s.playerCode)?s.playerCode:makePlayerCode();
    teacherFav=sanitizeFav(s.teacherFav,owned);
    for(const id of owned){
      const level=studentLevelOf(studentLevels[id]);
      const xp=s.studentXP?.[id];
      if(level<levelCapOf(id)&&Number.isSafeInteger(xp)&&xp>0)studentXP[id]=Math.min(xp,levelXP(level)-1);
    }
    const legacyXP=campaignAmount(s.campaign?.xpMaterials),legacyRankStock=campaignAmount(s.storyLimitMaterials);
    if(legacyXP||legacyRankStock){
      growthMigrated=true;
      const members=owned.filter(id=>studentLevelOf(studentLevels[id])<levelCapOf(id));
      const total=legacyXP*4;
      for(const [i,id] of members.entries())addStudentXP(id,Math.floor(total/members.length)+Number(i<total%members.length));
      coins+=legacyRankStock*100;
    }
    trainingStamina=readStamina(s.trainingStamina);
    campaignSave=readCampaignSave(s.campaign);
    campaignRatings=readCampaignRatings(s.campaignRatings);
    drillStars=readDrillStars(s.drillStars);
    for(const stage of DRILL_STAGES.slice(1))drillTierStars[stage.id]=readDrillStars(s.drillTierStars?.[stage.id]);
    drillUnlocked=Math.max(validDrillUnlock(s.drillUnlocked),Object.keys(drillStars).length?1:0);
    breakStars=readBreakStars(s.breakStars);
    breakUnlocked=readBreakUnlock(s.breakUnlocked);
    for(const [el,stages] of Object.entries(BREAK_TIERS)){
      if(Object.values(breakStars).some(r=>r[el]?.stars))breakUnlocked[el]=Math.max(1,breakUnlocked[el]);
      for(const stage of stages.slice(1))breakTierStars[stage.id]=readDrillStars(s.breakTierStars?.[stage.id]);
    }
    expBooks=Number.isSafeInteger(Number(s.expBooks))&&Number(s.expBooks)>0?Math.min(9999,Number(s.expBooks)):0;
    loginBonusDays=readLoginDays(s.loginBonusDays);
    const minimumTeacherXP=(campaignSave.cleared-campaignSave.pending.length)*TEACHER_CLEAR_XP;
    teacherXP=Math.max(minimumTeacherXP,campaignAmount(s.teacherXP));
    challengeSave=readChallengeSave(s.challenge);
    if(Array.isArray(s.claimedAchievements))for(const a of ACHIEVEMENTS)
      if(s.claimedAchievements.includes(a.id))claimedAchievements.add(a.id);
    if(Array.isArray(s.claimedChapters))for(const chapter of CAMPAIGN_CHAPTERS)
      if(s.claimedChapters.includes(chapter.id))claimedChapters.add(chapter.id);
    selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,CAMPAIGN.length-1)].id;
    eventCleared=Number.isSafeInteger(s.eventCleared)?Math.max(0,Math.min(EVENT_STAGES.length,s.eventCleared)):0;
  }
}catch(e){}
if(!party.length)party=[owned[0]];
// セーブコードを読み込んだあと、再読み込みまで古い状態で上書きしないようにする
let saveLocked=false;
function save(newMailClaim){
  if(saveLocked)return false;
  try{
    let stored=null;try{stored=JSON.parse(gameStorage.getItem('dd_save')||'null');}catch{}
    // 古いタブからの保存が、別のタブで受け取った配布と受取記録を消さないようにする。
    const priorClaims=readMailIds(stored?.schoolMail?.claimed);
    if(priorClaims.has(newMailClaim)||[...priorClaims].some(id=>!schoolMailClaimed.has(id)))return false;
    for(const id of readMailIds(stored?.schoolMail?.read))schoolMailRead.add(id);
    gameStorage.setItem('dd_save',JSON.stringify({coins,normalTickets,limitedTickets,owned,party,limitLevels,limitPieces,studentLevels,studentXP,studentBreaks,breakMaterials,breakStars,breakTierStars,breakUnlocked,expBooks,loginBonusDays,gears:gearBag,equips:gearEquips,equipQuest,skipSortiePick,controlScheme,trainingStamina,campaign:campaignSave,eventCleared,campaignRatings,drillStars,drillTierStars,drillUnlocked,teacherXP,teacherName,teacherIcon,teacherFrame,teacherIntro,teacherFav,playerCode,claimedChapters:[...claimedChapters],claimedAchievements:[...claimedAchievements],challenge:challengeSave,promotedStarter,gachaPity,schoolMail:{read:[...schoolMailRead],claimed:[...schoolMailClaimed]}}));
    return true;
  }catch{return false;}
}
const legacyChapterBonuses=creditCompletedChapters();
const legacyBlade=unlockBladeStudent();
if(rosterMigrated||growthMigrated||legacyChapterBonuses.length||legacyBlade)save();

let promoSelection=null;
function renderPromotion(){
  $('promoStatus').textContent=promotedStarter?`${displayName(charOf(promotedStarter))}はSSRに昇格済み`:'所持：1枚（未使用）';
  $('promoOpen').hidden=!!promotedStarter;
}
function renderPromoPreview(){
  const c=promoSelection&&charOf(promoSelection);
  $('promoApply').disabled=!c||!!promotedStarter;
  if(!c){$('promoPreview').textContent='キャラを選ぶと昇格後の効果が見られます。';return;}
  const level=limitLevels[c.name]||0,lv=studentLevelOf(studentLevels[c.name]);
  $('promoPreview').textContent=`${displayName(c)}：${unitRarity(c,false,level)} → SSR（${level}凸 → 0凸）\n最大HP ${limitHP(c,level,false,lv)} → ${limitHP(c,0,true,lv)}\n基本攻撃 ${shownAttack(c,level,false,lv)} → ${shownAttack(c,0,true,lv)}`;
}
function openPromotion(){
  if(promotedStarter||run||N.mode||!$('trainingOv').classList.contains('show'))return;
  promoSelection=null;
  const list=$('promoChoices');list.replaceChildren();
  for(const name of STARTER){
    if(!owned.includes(name))continue;
    const c=charOf(name),button=document.createElement('button'),label=document.createElement('span');
    button.type='button';button.className='chip';button.setAttribute('aria-pressed','false');
    label.textContent=displayName(c);button.append(skinThumb(c.skin),label);
    button.onclick=()=>{
      promoSelection=name;
      for(const b of list.children){b.className='chip'+(b===button?' sel':'');b.setAttribute('aria-pressed',String(b===button));}
      renderPromoPreview();
    };
    list.appendChild(button);
  }
  renderPromoPreview();
  $('trainingOv').inert=true;$('promoOv').classList.add('show');
  $('promoDialogTitle').focus?.();
}
function closePromotion(){
  $('promoOv').classList.remove('show');$('trainingOv').inert=false;promoSelection=null;
  (promotedStarter?$('trainingTitle'):$('promoOpen')).focus?.();
}
function applyPromotion(){
  if(promotedStarter||!validPromotion(promoSelection,owned)||!$('promoOv').classList.contains('show')||run||N.mode)return;
  promotedStarter=promoSelection;
  delete limitLevels[promotedStarter];
  save();closePromotion();renderMenu();
}
$('promoOpen').onclick=openPromotion;
$('promoCancel').onclick=closePromotion;
$('promoApply').onclick=applyPromotion;
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('promoOv').classList.contains('show')){e.preventDefault();closePromotion();}
});


// 期間限定クエスト：作戦を押したときだけ詳細と出撃ボタンをポップアップで出す
function openEventBrief(){const b=document.querySelector('#eventOv .event-brief');b.classList.add('open');$('eventSortie').focus?.({preventScroll:true});}
function closeEventBrief(){document.querySelector('#eventOv .event-brief')?.classList.remove('open');}
$('eventBriefClose').onclick=()=>{closeEventBrief();$('eventMissions').children[eventSelected%5]?.focus?.({preventScroll:true});};
for(const id of ['eventSortie','eventHost','eventReplayIntro','eventReplayOutro'])$(id).addEventListener('click',closeEventBrief);
$('eventBack').addEventListener('click',closeEventBrief);

